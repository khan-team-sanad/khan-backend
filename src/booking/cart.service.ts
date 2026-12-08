import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { BookingStatus } from '../common/enums/booking_status.js';
import { DeliveryMethod } from '../common/enums/delivery_method.js';
import { RentalType } from '../common/enums/rental_type.js';
import { ReturnMethod } from '../common/enums/return_method.js';
import { ToolUnitStatus } from '../common/enums/toolUnit_status.js';
import { AddToCartDto } from './dto/request/customer/add-to-cart.dto.js';
import { SetDeliveryDto } from './dto/request/customer/set-delivery.dto.js';
import { ConfirmBookingDto } from './dto/request/customer/confirm-booking.dto.js';
import {
  CartChangedNotice,
  CartHold,
  MissingTool,
  PackageNotice,
  TechnicianPreview,
  UnavailableTool,
} from './dto/response/customer/cart.response.js';
import { BookingConfigService, SettingKey } from './booking-config.service.js';
import { bookingDetailSelect, cartSelect } from './booking.select.js';
import { serializableTransaction } from '../common/utils/serializable-transaction.js';
import {
  handoverStatusMessage,
  haversineKm,
  percentOf,
  rentalPrice,
  roundCash,
  serializeDelivery,
  splitEvenly,
  sumBy,
  tripFee,
} from './booking.pricing.js';
import { distinctTools } from '../technician-assignment/technician.helpers.js';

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
      tool: { select: { name: true, isActive: true, technicianFee: true } },
    },
    orderBy: { id: 'asc' },
  },
  bookingPackages: {
    select: {
      id: true,
      package: { select: { id: true, name: true, hourlyPrice: true, dailyPrice: true } },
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

  // Placing a booking is allowed at any hour; business hours only limit handover and return (C94).
  async confirmBooking(customerId: number, dto: ConfirmBookingDto) {
    const technicianToolIds = [...new Set(dto.technicianToolIds ?? [])];
    if (dto.withTechnician && technicianToolIds.length === 0) {
      throw new BadRequestException('حدد الأدوات التي تريد لها فنياً');
    }

    const [protectionPercent, technicianRate] = await Promise.all([
      dto.withProtection ? this.config.setting(SettingKey.PROTECTION_FEE_PERCENT) : 0,
      technicianToolIds.length ? this.config.setting(SettingKey.TECHNICIAN_COMMISSION_PERCENT) : 0,
    ]);

    const result = await serializableTransaction(this.prisma, async (tx) => {
      // An expired hold does not block confirmation; availability is re-checked below.
      const cart = await tx.booking.findFirst({
        where: { customerId, status: BookingStatus.INCART },
        select: confirmCartSelect,
      });

      if (!cart || cart.bookingItems.length === 0) {
        throw new BadRequestException('السلة فارغة');
      }

      // The cart changes are committed and the customer is asked to review them before confirming.
      const { unitIds, notice } = await this.secureCart(tx, cart);
      if (notice) return { notice };

      const technician = technicianToolIds.length
        ? this.technicianFeeFor(cart.bookingItems, technicianToolIds)
        : null;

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

      if (technician) {
        await tx.technicianAssignment.create({
          data: {
            bookingId: cart.id,
            technicianFee: technician.fee,
            commissionRateAtBooking: technicianRate,
            tools: { create: technician.tools.map((tool) => ({ toolId: tool.id })) },
          },
        });
      }

      return { bookingId: cart.id };
    });

    if ('notice' in result) {
      throw new ConflictException({ ...result.notice, cart: await this.getCart(customerId) });
    }

    const booking = await this.prisma.booking.findUnique({
      where: { id: result.bookingId },
      select: bookingDetailSelect,
    });

    return booking ? { ...booking, statusMessage: handoverStatusMessage(booking) } : booking;
  }

  // The fee covers only the tools the customer picked, once each. Other cart tools are left alone.
  private technicianFeeFor(items: ConfirmCart['bookingItems'], toolIds: number[]) {
    const inCart = new Map(
      distinctTools(items.map((item) => ({ id: item.toolId, ...item.tool }))).map((tool) => [tool.id, tool]),
    );

    const tools = toolIds.map((id) => {
      const tool = inCart.get(id);
      if (!tool) throw new BadRequestException('إحدى الأدوات المختارة ليست ضمن السلة');
      if (tool.technicianFee <= 0) {
        throw new BadRequestException(`لا تتوفر خدمة فني للأداة ${tool.name}`);
      }
      return tool;
    });

    return { fee: sumBy(tools, (tool) => tool.technicianFee), tools };
  }

  // Re-checks every cart line before renting (C82, C95, C14):
  // - a deactivated tool is removed from the cart;
  // - a copy that is no longer AVAILABLE, or is held by another active cart, is swapped for a free copy
  //   of the same tool (company copies only for package lines);
  // - a package that lost a tool or a company copy is split into single tools at their normal prices.
  // Returns a notice when the cart had to change, so the customer reviews it before confirming.
  private async secureCart(
    tx: Tx,
    cart: ConfirmCart,
  ): Promise<{ unitIds: number[]; notice: CartChangedNotice | null }> {
    const freeUnits = await tx.toolUnit.findMany({
      where: {
        id: { in: cart.bookingItems.map((i) => i.toolUnitId!) },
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
    const unitIds: number[] = [];
    const removed = new Map<number, UnavailableTool>();
    const splitPackageIds = new Set<number>();

    const removeLine = async (item: ConfirmCart['bookingItems'][number]) => {
      await tx.bookingItem.delete({ where: { id: item.id } });
      const entry = removed.get(item.toolId) ?? {
        toolId: item.toolId,
        name: item.tool.name,
        unavailableCount: 0,
      };
      entry.unavailableCount += 1;
      removed.set(item.toolId, entry);
    };

    const useUnit = async (item: ConfirmCart['bookingItems'][number], unitId: number) => {
      if (unitId !== item.toolUnitId) {
        await tx.bookingItem.update({ where: { id: item.id }, data: { toolUnitId: unitId } });
      }
      unitIds.push(unitId);
    };

    for (const item of cart.bookingItems) {
      if (!item.tool.isActive) {
        if (item.packageId) splitPackageIds.add(item.packageId);
        await removeLine(item);
        continue;
      }

      if (freeIds.has(item.toolUnitId!)) {
        unitIds.push(item.toolUnitId!);
        continue;
      }

      const isPackageLine = item.packageId !== null;
      const [replacementId] = await this.pickUnits(tx, cart.id, item.toolId, 1, isPackageLine);
      if (replacementId) {
        await useUnit(item, replacementId);
        continue;
      }

      if (isPackageLine) {
        // No company copy left: the package is split, and as a single line any copy will do.
        splitPackageIds.add(item.packageId!);
        const [anyUnitId] = await this.pickUnits(tx, cart.id, item.toolId, 1, false);
        if (anyUnitId) {
          await useUnit(item, anyUnitId);
          continue;
        }
      }

      await removeLine(item);
    }

    const splitPackages = cart.bookingPackages
      .filter((bp) => splitPackageIds.has(bp.package.id))
      .map((bp) => ({ packageId: bp.package.id, name: bp.package.name }));

    for (const { packageId } of splitPackages) {
      await tx.bookingPackage.deleteMany({ where: { bookingId: cart.id, packageId } });
      await tx.bookingItem.updateMany({
        where: { bookingId: cart.id, packageId },
        data: { packageId: null },
      });
    }

    if (removed.size === 0 && splitPackages.length === 0) {
      return { unitIds, notice: null };
    }

    const remaining = await tx.bookingItem.count({ where: { bookingId: cart.id } });
    if (remaining === 0) {
      await tx.booking.delete({ where: { id: cart.id } });
    } else {
      // A fresh hold, so the customer has time to review the changed cart.
      await tx.booking.update({
        where: { id: cart.id },
        data: { expiresAt: this.config.cartExpiry() },
      });
    }

    return {
      unitIds,
      notice: {
        message:
          'تغيّرت السلة قبل التأكيد: بعض الأدوات لم تعد متاحة أو أصبحت غير مفعّلة، وتم تفكيك الباقات الناقصة إلى أدوات منفردة بسعرها العادي. يرجى مراجعة السلة ثم التأكيد مجدداً.',
        removedTools: [...removed.values()],
        splitPackages,
      },
    };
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

    // Cash totals are rounded the way the matching Payment row will be (C84).
    return {
      ...cart,
      delivery: serializeDelivery(cart.delivery),
      hold: this.holdInfo(cart.expiresAt),
      summary: {
        perHour:
          sumBy(singleItems, (i) => i.hourlyPriceAtBooking) + sumBy(packages, (p) => p.hourlyPrice),
        perDay:
          sumBy(singleItems, (i) => i.dailyPriceAtBooking) + sumBy(packages, (p) => p.dailyPrice),
        depositTotal: roundCash(sumBy(cart.bookingItems, (i) => i.depositAmountAtBooking)),
        deliveryTotal:
          roundCash(cart.delivery?.deliveryAmount ?? 0) +
          roundCash(cart.delivery?.collectionAmount ?? 0),
        protectionPercent: await this.config.setting(SettingKey.PROTECTION_FEE_PERCENT),
        technician: this.technicianPreview(cart),
      },
    };
  }

  // selectableTools are the ones the customer can tick. A tool with no fee does not block the booking.
  private technicianPreview(cart: Cart): TechnicianPreview {
    const tools = distinctTools(cart.bookingItems.map((item) => item.tool));
    const selectable = tools.filter((tool) => tool.technicianFee > 0);
    return {
      fee: roundCash(sumBy(selectable, (tool) => tool.technicianFee)),
      available: selectable.length > 0,
      selectableTools: selectable.map((tool) => ({
        id: tool.id,
        name: tool.name,
        technicianFee: tool.technicianFee,
      })),
      unsupportedTools: tools.filter((tool) => tool.technicianFee <= 0).map((tool) => tool.name),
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
