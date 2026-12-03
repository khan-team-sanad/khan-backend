import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  BookingStatus,
  DeliveryMethod,
  Prisma,
  RentalType,
  ReturnMethod,
  ToolUnitStatus,
} from '../generated/prisma/client.js';
import { AddToCartDto } from './dto/request/customer/add-to-cart.dto.js';
import { SetDeliveryDto } from './dto/request/customer/set-delivery.dto.js';
import { ConfirmBookingDto } from './dto/request/customer/confirm-booking.dto.js';
import {
  CartHold,
  MissingTool,
  PackageNotice,
  UnavailableTool,
} from './dto/response/customer/cart.response.js';
import { BookingConfigService, SettingKey } from './booking-config.service.js';
import { bookingDetailSelect, cartSelect } from './booking.select.js';
import { serializableTransaction } from '../common/utils/serializable-transaction.js';
import {
  haversineKm,
  percentOf,
  rentalPrice,
  roundToNearestTen,
  splitEvenly,
  sumBy,
  tripFee,
} from './booking.pricing.js';

type Tx = Prisma.TransactionClient;

type Cart = Prisma.BookingGetPayload<{ select: typeof cartSelect }>;

interface PricedTool {
  id: number;
  hourlyPrice: number;
  dailyPrice: number;
  depositAmount: number;
}

const confirmCartSelect = {
  id: true,
  bookingItems: {
    select: {
      id: true,
      toolId: true,
      toolUnitId: true,
      packageId: true,
      hourlyPriceAtBooking: true,
      dailyPriceAtBooking: true,
      tool: { select: { name: true } },
    },
  },
  bookingPackages: {
    select: {
      id: true,
      package: { select: { id: true, hourlyPrice: true, dailyPrice: true } },
    },
  },
} satisfies Prisma.BookingSelect;

type ConfirmCart = Prisma.BookingGetPayload<{ select: typeof confirmCartSelect }>;

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: BookingConfigService,
  ) {}

  // ==================== Cart ====================

  async getCart(customerId: number) {
    const cart = await this.findCart(customerId);
    return cart ? this.withSummary(cart) : null;
  }

  async addToCart(customerId: number, dto: AddToCartDto) {
    const notice = await serializableTransaction(this.prisma, async (tx) => {
      const cartId = await this.getOrCreateCartId(tx, customerId);

      if (dto.packageId) {
        return this.addPackage(tx, cartId, dto.packageId);
      }

      await this.addTool(tx, cartId, dto.toolId!, dto.quantity ?? 1);
      return null;
    });

    const cart = (await this.getCart(customerId))!;

    return {
      notice,
      expiresAt: cart.hold.expiresAt,
      message: cart.hold.message,
      cart,
    };
  }

  async removeCartItem(customerId: number, itemId: number) {
    const cart = await this.requireCart(customerId);
    const item = cart.bookingItems.find((i) => i.id === itemId);

    if (!item) {
      throw new NotFoundException('العنصر غير موجود في السلة');
    }
    if (item.packageId) {
      throw new BadRequestException('هذا العنصر جزء من باقة، يرجى حذف الباقة كاملة');
    }

    await this.prisma.bookingItem.delete({ where: { id: itemId } });
    return this.cartAfterRemoval(customerId, cart.id);
  }

  async removeCartPackage(customerId: number, packageId: number) {
    const cart = await this.requireCart(customerId);

    if (!cart.bookingPackages.some((bp) => bp.package.id === packageId)) {
      throw new NotFoundException('الباقة غير موجودة في السلة');
    }

    await this.prisma.$transaction([
      this.prisma.bookingItem.deleteMany({ where: { bookingId: cart.id, packageId } }),
      this.prisma.bookingPackage.deleteMany({ where: { bookingId: cart.id, packageId } }),
    ]);

    return this.cartAfterRemoval(customerId, cart.id);
  }

  async setDelivery(customerId: number, dto: SetDeliveryDto) {
    const cart = await this.requireCart(customerId);
    const trip = await this.tripDetails(dto);

    await this.prisma.$transaction([
      this.prisma.booking.update({
        where: { id: cart.id },
        data: { deliveryMethod: dto.deliveryMethod, returnMethod: dto.returnMethod },
      }),
      trip
        ? this.prisma.bookingDelivery.upsert({
            where: { bookingId: cart.id },
            create: { bookingId: cart.id, ...trip },
            update: trip,
          })
        : this.prisma.bookingDelivery.deleteMany({ where: { bookingId: cart.id } }),
    ]);

    return this.getCart(customerId);
  }

  // ==================== Confirm ====================

  async confirmBooking(customerId: number, dto: ConfirmBookingDto) {
    this.config.assertBusinessHours();

    const protectionPercent = dto.withProtection
      ? await this.config.setting(SettingKey.PROTECTION_FEE_PERCENT)
      : 0;

    const bookingId = await serializableTransaction(this.prisma, async (tx) => {
      // An expired hold does not block confirmation; availability is re-checked below.
      const cart = await tx.booking.findFirst({
        where: { customerId, status: BookingStatus.INCART },
        select: confirmCartSelect,
      });

      if (!cart || cart.bookingItems.length === 0) {
        throw new BadRequestException('السلة فارغة');
      }

      const unitIds = await this.secureCartUnits(tx, cart);
      await this.rentUnits(tx, unitIds);
      const rentalTotal = await this.priceCart(tx, cart, dto, protectionPercent);

      await tx.booking.update({
        where: { id: cart.id },
        data: {
          status: BookingStatus.CONFIRMED,
          code: `KH-${String(cart.id).padStart(6, '0')}`,
          rentalType: dto.rentalType,
          duration: dto.duration,
          rentalTotal,
          confirmedAt: new Date(),
          expiresAt: null,
        },
      });

      return cart.id;
    });

    return this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: bookingDetailSelect,
    });
  }

  // Re-checks every cart unit. A unit is still ours if it is AVAILABLE and not held by another
  // cart whose hold is active. A taken unit is swapped for a free unit of the same tool
  // (company units only for package lines). Returns the final unit ids to rent.
  private async secureCartUnits(tx: Tx, cart: ConfirmCart) {
    const unitIds = cart.bookingItems.map((i) => i.toolUnitId!);

    const freeUnits = await tx.toolUnit.findMany({
      where: {
        id: { in: unitIds },
        status: ToolUnitStatus.AVAILABLE,
        bookingItems: {
          none: {
            booking: {
              id: { not: cart.id },
              status: BookingStatus.INCART,
              expiresAt: { gt: new Date() },
            },
          },
        },
      },
      select: { id: true },
    });

    const freeIds = new Set(freeUnits.map((u) => u.id));
    const finalIds: number[] = [];
    const unavailable = new Map<number, UnavailableTool>();

    for (const item of cart.bookingItems) {
      if (freeIds.has(item.toolUnitId!)) {
        finalIds.push(item.toolUnitId!);
        continue;
      }

      const [replacementId] = await this.pickUnits(tx, cart.id, item.toolId, 1, item.packageId !== null);

      if (replacementId) {
        await tx.bookingItem.update({
          where: { id: item.id },
          data: { toolUnitId: replacementId },
        });
        finalIds.push(replacementId);
        continue;
      }

      const entry = unavailable.get(item.toolId) ?? {
        toolId: item.toolId,
        name: item.tool.name,
        unavailableCount: 0,
      };
      entry.unavailableCount += 1;
      unavailable.set(item.toolId, entry);
    }

    if (unavailable.size > 0) {
      throw new BadRequestException({
        message:
          'عذراً، تم حجز بعض الأدوات التي اخترتها من قِبل مستخدم آخر بعد انتهاء مهلة الحجز المؤقت. يرجى مراجعة السلة وتحديث اختياراتك.',
        unavailableTools: [...unavailable.values()],
      });
    }

    return finalIds;
  }

  private async rentUnits(tx: Tx, unitIds: number[]) {
    const { count } = await tx.toolUnit.updateMany({
      where: { id: { in: unitIds }, status: ToolUnitStatus.AVAILABLE },
      data: { status: ToolUnitStatus.RENTED },
    });

    if (count !== unitIds.length) {
      throw new ConflictException('إحدى النسخ في السلة لم تعد متاحة، يرجى تحديث السلة');
    }
  }

  // Returns rentalTotal (net rent only). Package lines keep a zero price;
  // the package price lives on BookingPackage and its protection is split across its lines.
  private async priceCart(
    tx: Tx,
    cart: ConfirmCart,
    dto: ConfirmBookingDto,
    protectionPercent: number,
  ) {
    let rentalTotal = 0;

    for (const item of cart.bookingItems.filter((i) => !i.packageId)) {
      const price = rentalPrice(
        dto.rentalType,
        { hourlyPrice: item.hourlyPriceAtBooking, dailyPrice: item.dailyPriceAtBooking },
        dto.duration,
      );

      rentalTotal += price;
      await tx.bookingItem.update({
        where: { id: item.id },
        data: {
          priceAtBooking: price,
          protectionFeeAtBooking: percentOf(price, protectionPercent),
        },
      });
    }

    for (const bookingPackage of cart.bookingPackages) {
      const price = rentalPrice(dto.rentalType, bookingPackage.package, dto.duration);
      const lines = cart.bookingItems.filter((i) => i.packageId === bookingPackage.package.id);
      const protectionShares = splitEvenly(percentOf(price, protectionPercent), lines.length);

      rentalTotal += price;
      await tx.bookingPackage.update({
        where: { id: bookingPackage.id },
        data: { packagePriceAtBooking: price },
      });

      for (const [index, line] of lines.entries()) {
        await tx.bookingItem.update({
          where: { id: line.id },
          data: { protectionFeeAtBooking: protectionShares[index] },
        });
      }
    }

    return rentalTotal;
  }

  // ==================== Adding tools & packages ====================

  private async addTool(tx: Tx, cartId: number, toolId: number, quantity: number) {
    const tool = await tx.tool.findFirst({
      where: { id: toolId, isActive: true },
      select: { id: true, name: true, hourlyPrice: true, dailyPrice: true, depositAmount: true },
    });

    if (!tool) {
      throw new NotFoundException('الأداة غير موجودة أو غير متاحة');
    }

    const unitIds = await this.pickUnits(tx, cartId, tool.id, quantity, false);
    if (unitIds.length < quantity) {
      throw new ConflictException(
        `لا يتوفر حالياً سوى ${unitIds.length} نسخة من ${tool.name}`,
      );
    }

    await tx.bookingItem.createMany({
      data: unitIds.map((unitId) => this.newLine(cartId, tool, unitId, null)),
    });
  }

  // Returns a notice when the package could not be provided in full.
  private async addPackage(tx: Tx, cartId: number, packageId: number): Promise<PackageNotice | null> {
    const pkg = await tx.package.findFirst({
      where: { id: packageId, isActive: true },
      select: {
        id: true,
        name: true,
        packageTools: {
          select: {
            quantity: true,
            tool: {
              select: {
                id: true,
                name: true,
                hourlyPrice: true,
                dailyPrice: true,
                depositAmount: true,
                isActive: true,
              },
            },
          },
        },
      },
    });

    if (!pkg) {
      throw new NotFoundException('الباقة غير موجودة أو غير متاحة');
    }

    const alreadyInCart = await tx.bookingPackage.findUnique({
      where: { bookingId_packageId: { bookingId: cartId, packageId } },
    });
    if (alreadyInCart) {
      throw new ConflictException('الباقة موجودة في السلة مسبقاً');
    }

    const allToolsActive = pkg.packageTools.every((pt) => pt.tool.isActive);
    const picks = allToolsActive ? await this.pickPackageUnits(tx, cartId, pkg.packageTools) : null;

    if (picks) {
      await tx.bookingPackage.create({
        data: { bookingId: cartId, packageId, packagePriceAtBooking: 0 },
      });
      await tx.bookingItem.createMany({
        data: picks.flatMap(({ tool, unitIds }) =>
          unitIds.map((unitId) => this.newLine(cartId, tool, unitId, packageId)),
        ),
      });
      return null;
    }

    const { addedCount, missingTools } = await this.addAvailableTools(tx, cartId, pkg.packageTools);

    if (addedCount === 0) {
      throw new ConflictException(`لا تتوفر حالياً أي أداة من أدوات الباقة "${pkg.name}"`);
    }

    return {
      message: `تعذّر توفير الباقة "${pkg.name}" كاملة، لذلك أُضيفت الأدوات المتاحة منها فقط بسعرها العادي ولا يُطبَّق خصم الباقة`,
      missingTools,
    };
  }

  // Package fallback: adds whatever units are available as normal single lines (no package price)
  // and reports every tool that is inactive or short.
  private async addAvailableTools(
    tx: Tx,
    cartId: number,
    packageTools: { quantity: number; tool: PricedTool & { name: string; isActive: boolean } }[],
  ) {
    const missingTools: MissingTool[] = [];
    let addedCount = 0;

    for (const { tool, quantity } of packageTools) {
      const unitIds = tool.isActive ? await this.pickUnits(tx, cartId, tool.id, quantity, false) : [];

      if (unitIds.length > 0) {
        await tx.bookingItem.createMany({
          data: unitIds.map((unitId) => this.newLine(cartId, tool, unitId, null)),
        });
        addedCount += unitIds.length;
      }

      if (unitIds.length < quantity) {
        missingTools.push({
          toolId: tool.id,
          name: tool.name,
          requested: quantity,
          added: unitIds.length,
        });
      }
    }

    return { addedCount, missingTools };
  }

  // Packages use company units only. Returns null if any tool is short.
  private async pickPackageUnits(
    tx: Tx,
    cartId: number,
    packageTools: { quantity: number; tool: PricedTool }[],
  ) {
    const picks: { tool: PricedTool; unitIds: number[] }[] = [];

    for (const { tool, quantity } of packageTools) {
      const unitIds = await this.pickUnits(tx, cartId, tool.id, quantity, true);
      if (unitIds.length < quantity) return null;
      picks.push({ tool, unitIds });
    }

    return picks;
  }

  // Returns up to `quantity` AVAILABLE units that are not already in this cart and not held by
  // another cart whose hold is still active (expired carts no longer hold units).
  // Two requests picking the same unit at once are caught by the SERIALIZABLE transaction.
  private async pickUnits(
    tx: Tx,
    cartId: number,
    toolId: number,
    quantity: number,
    companyOnly: boolean,
  ) {
    const units = await tx.toolUnit.findMany({
      where: {
        toolId,
        status: ToolUnitStatus.AVAILABLE,
        ...(companyOnly && { ownerId: null }),
        bookingItems: {
          none: {
            booking: {
              status: BookingStatus.INCART,
              OR: [{ expiresAt: { gt: new Date() } }, { id: cartId }],
            },
          },
        },
      },
      orderBy: { code: 'asc' },
      take: quantity,
      select: { id: true },
    });

    return units.map((u) => u.id);
  }

  private newLine(
    bookingId: number,
    tool: PricedTool,
    toolUnitId: number,
    packageId: number | null,
  ): Prisma.BookingItemCreateManyInput {
    return {
      bookingId,
      toolId: tool.id,
      toolUnitId,
      packageId,
      hourlyPriceAtBooking: tool.hourlyPrice,
      dailyPriceAtBooking: tool.dailyPrice,
      depositAmountAtBooking: tool.depositAmount,
      priceAtBooking: 0,
    };
  }

  // ==================== Helpers ====================

  // An expired cart is kept with its items; only the exclusive hold on its units ends.
  private findCart(customerId: number) {
    return this.prisma.booking.findFirst({
      where: { customerId, status: BookingStatus.INCART },
      select: cartSelect,
    });
  }

  private async requireCart(customerId: number) {
    const cart = await this.findCart(customerId);
    if (!cart) {
      throw new NotFoundException('السلة فارغة');
    }
    return cart;
  }

  // The hold timer starts with the first item and is never reset by later additions.
  private async getOrCreateCartId(tx: Tx, customerId: number) {
    const cart = await tx.booking.findFirst({
      where: { customerId, status: BookingStatus.INCART },
      select: { id: true },
    });

    if (cart) {
      return cart.id;
    }

    const created = await tx.booking.create({
      data: {
        customerId,
        status: BookingStatus.INCART,
        rentalType: RentalType.DAILY,
        deliveryMethod: DeliveryMethod.PICKUP,
        returnMethod: ReturnMethod.SELF,
        rentalTotal: 0,
        expiresAt: this.config.cartExpiry(),
      },
      select: { id: true },
    });

    return created.id;
  }

  private async cartAfterRemoval(customerId: number, cartId: number) {
    const remaining = await this.prisma.bookingItem.count({ where: { bookingId: cartId } });

    if (remaining === 0) {
      await this.prisma.booking.delete({ where: { id: cartId } });
      return null;
    }

    return this.getCart(customerId);
  }

  private async tripDetails(dto: SetDeliveryDto) {
    const isDelivery = dto.deliveryMethod === DeliveryMethod.DELIVERY;
    const isCollection = dto.returnMethod === ReturnMethod.COLLECTION;

    if (!isDelivery && !isCollection) return null;

    const [pricePerKm, minimumFee] = await Promise.all([
      this.config.setting(SettingKey.PRICE_PER_KM),
      this.config.setting(SettingKey.MINIMUM_DELIVERY_FEE),
    ]);

    const km = haversineKm(this.config.storeLocation, {
      lat: dto.latitude!,
      lng: dto.longitude!,
    });
    const fee = tripFee(km, pricePerKm, minimumFee);

    return {
      addressText: dto.addressText!,
      latitude: dto.latitude!,
      longitude: dto.longitude!,
      deliveryAmount: isDelivery ? fee : 0,
      collectionAmount: isCollection ? fee : 0,
    };
  }

  private async withSummary(cart: Cart) {
    const singleItems = cart.bookingItems.filter((i) => !i.packageId);
    const packages = cart.bookingPackages.map((bp) => bp.package);

    return {
      ...cart,
      hold: this.holdInfo(cart.expiresAt),
      summary: {
        perHour: roundToNearestTen(
          sumBy(singleItems, (i) => i.hourlyPriceAtBooking) + sumBy(packages, (p) => p.hourlyPrice),
        ),
        perDay: roundToNearestTen(
          sumBy(singleItems, (i) => i.dailyPriceAtBooking) + sumBy(packages, (p) => p.dailyPrice),
        ),
        depositTotal: roundToNearestTen(sumBy(cart.bookingItems, (i) => i.depositAmountAtBooking)),
        deliveryTotal: roundToNearestTen(
          (cart.delivery?.deliveryAmount ?? 0) + (cart.delivery?.collectionAmount ?? 0),
        ),
        protectionPercent: await this.config.setting(SettingKey.PROTECTION_FEE_PERCENT),
      },
    };
  }

  private holdInfo(expiresAt: Date | null): CartHold {
    const minutes = this.config.cartHoldMinutes;
    const isActive = !this.isExpired(expiresAt);

    return {
      expiresAt,
      isActive,
      message: isActive
        ? `الأدوات التي تختارها تُحجز لك مؤقتاً لمدة ${minutes} دقائق فقط لإتمام الحجز.`
        : `لقد انتهت مدة الحجز المؤقت (${minutes} دقائق). لا تزال أدواتك في السلة، ولكن لم تعد محجوزة حصرياً لك وقد يتم حجزها من قِبل مستخدمين آخرين.`,
    };
  }

  private isExpired(expiresAt: Date | null) {
    return !expiresAt || expiresAt <= new Date();
  }
}
