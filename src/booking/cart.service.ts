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
import { BookingConfigService, SettingKey } from './booking-config.service.js';
import { bookingDetailSelect, cartSelect } from './booking.select.js';
import {
  haversineKm,
  percentOf,
  splitEvenly,
  sumBy,
  technicianFeeFor,
  tripFee,
  unitPrice,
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
      toolUnitId: true,
      packageId: true,
      hourlyPriceAtBooking: true,
      dailyPriceAtBooking: true,
      tool: { select: { id: true, name: true, technicianFee: true } },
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
    const cart = await this.findActiveCart(customerId);
    return cart ? this.withSummary(cart) : null;
  }

  async addToCart(customerId: number, dto: AddToCartDto) {
    const notice = await this.prisma.$transaction(async (tx) => {
      const cartId = await this.getOrCreateCartId(tx, customerId);

      if (dto.packageId) {
        return this.addPackage(tx, cartId, dto.packageId);
      }

      await this.addTool(tx, cartId, dto.toolId!, dto.quantity ?? 1);
      return null;
    });

    return { notice, cart: await this.getCart(customerId) };
  }

  async removeCartItem(customerId: number, itemId: number) {
    const cart = await this.requireActiveCart(customerId);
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
    const cart = await this.requireActiveCart(customerId);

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
    const cart = await this.requireActiveCart(customerId);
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
    const protectionPercent = dto.withProtection
      ? await this.config.setting(SettingKey.PROTECTION_FEE_PERCENT)
      : 0;

    const bookingId = await this.prisma.$transaction(async (tx) => {
      const cart = await tx.booking.findFirst({
        where: {
          customerId,
          status: BookingStatus.INCART,
          expiresAt: { gt: new Date() },
        },
        select: confirmCartSelect,
      });

      if (!cart || cart.bookingItems.length === 0) {
        throw new BadRequestException('السلة فارغة أو انتهت مهلة الحجز المؤقت');
      }

      await this.rentUnits(tx, cart);
      const rentalTotal = await this.priceCart(tx, cart, dto, protectionPercent);

      await tx.booking.update({
        where: { id: cart.id },
        data: {
          status: BookingStatus.CONFIRMED,
          rentalType: dto.rentalType,
          duration: dto.duration,
          rentalTotal,
          confirmedAt: new Date(),
          expiresAt: null,
        },
      });

      if (dto.needsTechnician) {
        await this.createTechnicianRequest(tx, cart);
      }

      return cart.id;
    });

    return this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: bookingDetailSelect,
    });
  }

  private async rentUnits(tx: Tx, cart: ConfirmCart) {
    const unitIds = cart.bookingItems.map((i) => i.toolUnitId!);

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
      const price =
        unitPrice(dto.rentalType, {
          hourlyPrice: item.hourlyPriceAtBooking,
          dailyPrice: item.dailyPriceAtBooking,
        }) * dto.duration;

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
      const price = unitPrice(dto.rentalType, bookingPackage.package) * dto.duration;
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

  private async createTechnicianRequest(tx: Tx, cart: ConfirmCart) {
    const { fee, toolsWithoutFee } = technicianFeeFor(cart.bookingItems.map((i) => i.tool));

    if (toolsWithoutFee.length) {
      throw new BadRequestException(
        `لا يمكن طلب فني للأدوات التالية: ${toolsWithoutFee.join('، ')}`,
      );
    }

    await tx.technicianAssignment.create({
      data: {
        bookingId: cart.id,
        technicianFee: fee,
        commissionRateAtBooking: await this.config.setting(SettingKey.TECHNICIAN_COMMISSION_RATE),
      },
    });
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

    const unitIds = await this.pickUnits(tx, tool.id, quantity, false);
    if (unitIds.length < quantity) {
      throw new ConflictException(
        `لا يتوفر حالياً سوى ${unitIds.length} نسخة من ${tool.name}`,
      );
    }

    await tx.bookingItem.createMany({
      data: unitIds.map((unitId) => this.newLine(cartId, tool, unitId, null)),
    });
  }

  // Returns a notice when the package had to be split into single tools.
  private async addPackage(tx: Tx, cartId: number, packageId: number) {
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
    const picks = allToolsActive ? await this.pickPackageUnits(tx, pkg.packageTools) : null;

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

    const activeTools = pkg.packageTools.filter((pt) => pt.tool.isActive);
    if (activeTools.length === 0) {
      throw new ConflictException('الباقة غير متاحة حالياً');
    }

    for (const pt of activeTools) {
      await this.addTool(tx, cartId, pt.tool.id, pt.quantity);
    }

    return `تعذر توفير الباقة "${pkg.name}" كاملة، فأُضيفت أدواتها المتاحة كأدوات مفردة بأسعارها العادية`;
  }

  // Packages use company units only. Returns null if any tool is short.
  private async pickPackageUnits(
    tx: Tx,
    packageTools: { quantity: number; tool: PricedTool }[],
  ) {
    const picks: { tool: PricedTool; unitIds: number[] }[] = [];

    for (const { tool, quantity } of packageTools) {
      const unitIds = await this.pickUnits(tx, tool.id, quantity, true);
      if (unitIds.length < quantity) return null;
      picks.push({ tool, unitIds });
    }

    return picks;
  }

  // Locks and returns up to `quantity` AVAILABLE units that are not held by any active cart.
  // SKIP LOCKED makes concurrent requests pick different units instead of the same one.
  private async pickUnits(tx: Tx, toolId: number, quantity: number, companyOnly: boolean) {
    const rows = await tx.$queryRaw<{ id: number }[]>`
      SELECT u.id FROM "ToolUnit" u
      WHERE u."toolId" = ${toolId}
        AND u.status = 'AVAILABLE'
        ${companyOnly ? Prisma.sql`AND u."ownerId" IS NULL` : Prisma.empty}
        AND NOT EXISTS (
          SELECT 1 FROM "BookingItem" bi
          JOIN "Booking" b ON b.id = bi."bookingId"
          WHERE bi."toolUnitId" = u.id
            AND b.status = 'INCART'
            AND b."expiresAt" > NOW()
        )
      ORDER BY u.code
      LIMIT ${quantity}
      FOR UPDATE OF u SKIP LOCKED`;

    return rows.map((r) => r.id);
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

  private async findActiveCart(customerId: number) {
    const cart = await this.prisma.booking.findFirst({
      where: { customerId, status: BookingStatus.INCART },
      select: cartSelect,
    });

    if (cart && this.isExpired(cart.expiresAt)) {
      await this.prisma.booking.delete({ where: { id: cart.id } });
      return null;
    }

    return cart;
  }

  private async requireActiveCart(customerId: number) {
    const cart = await this.findActiveCart(customerId);
    if (!cart) {
      throw new NotFoundException('السلة فارغة أو انتهت مهلة الحجز المؤقت');
    }
    return cart;
  }

  // The hold timer starts with the first item and is not extended by later additions.
  private async getOrCreateCartId(tx: Tx, customerId: number) {
    const cart = await tx.booking.findFirst({
      where: { customerId, status: BookingStatus.INCART },
      select: { id: true, expiresAt: true },
    });

    if (cart && !this.isExpired(cart.expiresAt)) {
      return cart.id;
    }
    if (cart) {
      await tx.booking.delete({ where: { id: cart.id } });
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
    const technician = technicianFeeFor(cart.bookingItems.map((i) => i.tool));

    return {
      ...cart,
      summary: {
        perHour:
          sumBy(singleItems, (i) => i.hourlyPriceAtBooking) + sumBy(packages, (p) => p.hourlyPrice),
        perDay:
          sumBy(singleItems, (i) => i.dailyPriceAtBooking) + sumBy(packages, (p) => p.dailyPrice),
        depositTotal: sumBy(cart.bookingItems, (i) => i.depositAmountAtBooking),
        deliveryTotal: (cart.delivery?.deliveryAmount ?? 0) + (cart.delivery?.collectionAmount ?? 0),
        protectionPercent: await this.config.setting(SettingKey.PROTECTION_FEE_PERCENT),
        technicianFee: technician.fee,
        technicianAvailable: technician.toolsWithoutFee.length === 0,
      },
    };
  }

  private isExpired(expiresAt: Date | null) {
    return !expiresAt || expiresAt <= new Date();
  }
}
