import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateBookingDto } from './dto/request/customer/add-to-cart.dto.js';
import { UpdateBookingDto } from './dto/update-booking.dto.js';
import { BookingStatus } from '../common/enums/booking_status.js';
import { CancelReason } from '../common/enums/cancel_reason.js';
import { BookingItemToolDto } from './dto/request/customer/add-to-cart.dto.js';

@Injectable()
export class BookingService {
  constructor(private readonly prisma: PrismaService) {}

  // ==================== CART OPERATIONS ====================

  // GET OR CREATE CART - GET /booking/cart/:customerId
  async getOrCreateCart(customerId: number) {
    let cart = await this.prisma.booking.findFirst({
      where: { customerId, status: BookingStatus.INCART },
      include: {
        bookingDelivery: true,
        bookingPackages: { include: { package: true } },
        bookingItems: { include: { tool: true, toolUnit: true, package: true } },
        customer: true,
      },
    });

    if (!cart) {
      cart = await this.prisma.booking.create({
        data: {
          customerId,
          status: BookingStatus.INCART,
          rentalType: 'DAILY', // default, will be updated on checkout
          startTime: new Date(),
          endTime: new Date(Date.now() + 24 * 60 * 60 * 1000), // +1 day default
          deliveryMethod: 'PICKUP',
          returnMethod: 'SELF',
          rentalTotal: 0,
        },
        include: {
          bookingDelivery: true,
          bookingPackages: { include: { package: true } },
          bookingItems: { include: { tool: true, toolUnit: true, package: true } },
          customer: true,
        },
      });
    }

    return cart;
  }

  // ADD ITEM TO CART - POST /booking/cart/:customerId/items
  async addItemToCart(customerId: number, item: BookingItemToolDto) {
    const cart = await this.getOrCreateCart(customerId);

    // Check if tool/toolUnit already in cart
    const existingItem = await this.prisma.bookingItem.findFirst({
      where: {
        bookingId: cart.id,
        toolId: item.toolId,
        toolUnitId: item.toolUnitId ?? null,
        packageId: item.packageId ?? null,
      },
    });

    if (existingItem) {
      // Update quantity by creating new item (or you could add quantity field)
      throw new BadRequestException('هذا العنصر موجود بالفعل في السلة');
    }

    // Validate tool exists and get prices
    const tool = await this.prisma.tool.findUnique({ where: { id: item.toolId } });
    if (!tool) {
      throw new NotFoundException('الأداة غير موجودة');
    }

    // Validate toolUnit if provided
    if (item.toolUnitId) {
      const toolUnit = await this.prisma.toolUnit.findUnique({ where: { id: item.toolUnitId } });
      if (!toolUnit || toolUnit.toolId !== item.toolId) {
        throw new BadRequestException('وحدة الأداة غير صالحة');
      }
      if (toolUnit.status !== 'AVAILABLE') {
        throw new BadRequestException('وحدة الأداة غير متاحة');
      }
    }

    // Calculate prices based on rental type
    const hourlyPrice = item.hourlyPriceAtBooking ?? tool.hourlyPrice;
    const dailyPrice = item.dailyPriceAtBooking ?? tool.dailyPrice;
    const priceAtBooking = item.priceAtBooking ?? dailyPrice; // default to daily
    const depositAmount = item.depositAmountAtBooking ?? tool.depositAmount;
    const protectionFee = item.protectionFeeAtBooking ?? tool.protectionFee;

    const newItem = await this.prisma.bookingItem.create({
      data: {
        bookingId: cart.id,
        toolId: item.toolId,
        toolUnitId: item.toolUnitId,
        packageId: item.packageId,
        hourlyPriceAtBooking: hourlyPrice,
        dailyPriceAtBooking: dailyPrice,
        priceAtBooking,
        depositAmountAtBooking: depositAmount,
        protectionFeeAtBooking: protectionFee,
        damageLevel: item.damageLevel,
      },
      include: { tool: true, toolUnit: true, package: true },
    });

    // Recalculate cart total
    await this.recalculateCartTotal(cart.id);

    return this.findOne(cart.id);
  }

  // REMOVE ITEM FROM CART - DELETE /booking/cart/:customerId/items/:itemId
  async removeItemFromCart(customerId: number, itemId: number) {
    const cart = await this.getOrCreateCart(customerId);

    const item = await this.prisma.bookingItem.findUnique({ where: { id: itemId } });
    if (!item || item.bookingId !== cart.id) {
      throw new NotFoundException('العنصر غير موجود في السلة');
    }

    await this.prisma.bookingItem.delete({ where: { id: itemId } });
    await this.recalculateCartTotal(cart.id);

    return this.findOne(cart.id);
  }

  // UPDATE CART ITEM QUANTITY/PRICES - PATCH /booking/cart/:customerId/items/:itemId
  async updateCartItem(customerId: number, itemId: number, data: Partial<BookingItemToolDto>) {
    const cart = await this.getOrCreateCart(customerId);

    const item = await this.prisma.bookingItem.findUnique({ where: { id: itemId } });
    if (!item || item.bookingId !== cart.id) {
      throw new NotFoundException('العنصر غير موجود في السلة');
    }

    const updated = await this.prisma.bookingItem.update({
      where: { id: itemId },
      data: {
        toolUnitId: data.toolUnitId ?? item.toolUnitId,
        hourlyPriceAtBooking: data.hourlyPriceAtBooking ?? item.hourlyPriceAtBooking,
        dailyPriceAtBooking: data.dailyPriceAtBooking ?? item.dailyPriceAtBooking,
        priceAtBooking: data.priceAtBooking ?? item.priceAtBooking,
        depositAmountAtBooking: data.depositAmountAtBooking ?? item.depositAmountAtBooking,
        protectionFeeAtBooking: data.protectionFeeAtBooking ?? item.protectionFeeAtBooking,
        damageLevel: data.damageLevel ?? item.damageLevel,
      },
      include: { tool: true, toolUnit: true, package: true },
    });

    await this.recalculateCartTotal(cart.id);
    return this.findOne(cart.id);
  }

  // CLEAR CART - DELETE /booking/cart/:customerId
  async clearCart(customerId: number) {
    const cart = await this.prisma.booking.findFirst({
      where: { customerId, status: BookingStatus.INCART },
    });

    if (!cart) return { message: 'السلة فارغة بالفعل' };

    await this.prisma.bookingItem.deleteMany({ where: { bookingId: cart.id } });
    await this.prisma.bookingPackage.deleteMany({ where: { bookingId: cart.id } });
    await this.prisma.bookingDelivery.deleteMany({ where: { bookingId: cart.id } });
    await this.prisma.booking.delete({ where: { id: cart.id } });

    return { message: 'تم تفريغ السلة' };
  }

  // ==================== BOOKING OPERATIONS ====================

  // CREATE BOOKING (from cart or direct) - POST /booking
  async create(d: CreateBookingDto) {
    const { delivery, packages, items, ...data } = d;

    // If status is INCART, convert to CONFIRMED
    const status = data.status === BookingStatus.INCART ? BookingStatus.CONFIRMED : (data.status ?? BookingStatus.CONFIRMED);

    try {
      return await this.prisma.booking.create({
        data: {
          ...data,
          status,
          startTime: new Date(data.startTime),
          endTime: new Date(data.endTime),
          bookingDelivery: { create: delivery },
          bookingPackages: packages
            ? { create: packages.map((p) => ({ packageId: p.packageId, packagePriceAtBooking: p.packagePriceAtBooking })) }
            : undefined,
          bookingItems: items
            ? { create: items.map((i) => ({ ...i, protectionFeeAtBooking: i.protectionFeeAtBooking ?? 0 })) }
            : undefined,
        },
        include: {
          bookingDelivery: true,
          bookingPackages: { include: { package: true } },
          bookingItems: { include: { tool: true, toolUnit: true, package: true } },
          customer: true,
        },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الحجز موجود مسبقاً');
      }
      throw e;
    }
  }

  // CONVERT CART TO BOOKING - POST /booking/cart/:customerId/checkout
  async checkoutCart(customerId: number, data: { startTime: string; endTime: string; rentalType: string; deliveryMethod: string; returnMethod: string; delivery?: any }) {
    const cart = await this.getOrCreateCart(customerId);

    if (!cart.bookingItems || cart.bookingItems.length === 0) {
      throw new BadRequestException('السلة فارغة، لا يمكن إتمام الحجز');
    }

    // Validate availability of all items
    for (const item of cart.bookingItems) {
      if (item.toolUnitId) {
        const toolUnit = await this.prisma.toolUnit.findUnique({ where: { id: item.toolUnitId } });
        if (!toolUnit || toolUnit.status !== 'AVAILABLE') {
          throw new BadRequestException(`الأداة ${item.tool.name} غير متاحة للحجز`);
        }
      }
    }

    // Calculate totals
    const rentalTotal = await this.calculateRentalTotal(cart.id, data.rentalType as any, new Date(data.startTime), new Date(data.endTime));

    const booking = await this.prisma.booking.update({
      where: { id: cart.id },
      data: {
        status: BookingStatus.CONFIRMED,
        rentalType: data.rentalType as any,
        startTime: new Date(data.startTime),
        endTime: new Date(data.endTime),
        deliveryMethod: data.deliveryMethod as any,
        returnMethod: data.returnMethod as any,
        rentalTotal,
        bookingDelivery: data.delivery ? { create: data.delivery } : undefined,
      },
      include: {
        bookingDelivery: true,
        bookingPackages: { include: { package: true } },
        bookingItems: { include: { tool: true, toolUnit: true, package: true } },
        customer: true,
      },
    });

    // Reserve tool units
    for (const item of booking.bookingItems) {
      if (item.toolUnitId) {
        await this.prisma.toolUnit.update({
          where: { id: item.toolUnitId },
          data: { status: 'RENTED' },
        });
      }
    }

    return booking;
  }

  // GET ALL BOOKINGS - GET /booking
  async findAll() {
    return this.prisma.booking.findMany({
      include: {
        bookingDelivery: true,
        bookingPackages: { include: { package: true } },
        bookingItems: { include: { tool: true, toolUnit: true, package: true } },
        customer: true,
        technicianAssignment: true,
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET BY ID - GET /booking/:id
  async findOne(id: number) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        bookingDelivery: true,
        bookingPackages: { include: { package: true } },
        bookingItems: { include: { tool: true, toolUnit: true, package: true, inspection: true } },
        customer: true,
        technicianAssignment: { include: { technician: true } },
        payments: true,
        cancelledByUser: true,
      },
    });

    if (!booking) {
      throw new NotFoundException(`Booking with ID #${id} not found`);
    }

    return booking;
  }

  // GET CUSTOMER BOOKINGS - GET /booking/customer/:customerId
  async findByCustomer(customerId: number) {
    return this.prisma.booking.findMany({
      where: { customerId },
      include: {
        bookingDelivery: true,
        bookingPackages: { include: { package: true } },
        bookingItems: { include: { tool: true, toolUnit: true, package: true } },
        technicianAssignment: true,
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // UPDATE BOOKING - PATCH /booking/:id
  async update(id: number, d: UpdateBookingDto) {
    await this.findOne(id);

    const { delivery, packages, items, ...data } = d;
    try {
      return await this.prisma.booking.update({
        where: { id },
        data: {
          ...data,
          startTime: data.startTime ? new Date(data.startTime) : undefined,
          endTime: data.endTime ? new Date(data.endTime) : undefined,
          bookingDelivery: delivery
            ? { upsert: { create: delivery, update: delivery } }
            : undefined,
          bookingPackages: packages
            ? { deleteMany: {}, create: packages.map((p) => ({ packageId: p.packageId, packagePriceAtBooking: p.packagePriceAtBooking })) }
            : undefined,
          bookingItems: items
            ? { deleteMany: {}, create: items.map((i) => ({ ...i, protectionFeeAtBooking: i.protectionFeeAtBooking ?? 0 })) }
            : undefined,
        },
        include: {
          bookingDelivery: true,
          bookingPackages: { include: { package: true } },
          bookingItems: { include: { tool: true, toolUnit: true, package: true } },
        },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الحجز موجود مسبقاً');
      }
      throw e;
    }
  }

  // UPDATE STATUS - PATCH /booking/:id/status
  async updateStatus(id: number, status: BookingStatus, userId?: number) {
    const booking = await this.findOne(id);

    // Validate status transitions
    const validTransitions: Record<BookingStatus, BookingStatus[]> = {
      [BookingStatus.INCART]: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
      [BookingStatus.CONFIRMED]: [BookingStatus.ACTIVE, BookingStatus.CANCELLED],
      [BookingStatus.ACTIVE]: [BookingStatus.RETURNED, BookingStatus.CANCELLED],
      [BookingStatus.RETURNED]: [BookingStatus.COMPLETED],
      [BookingStatus.COMPLETED]: [],
      [BookingStatus.CANCELLED]: [],
    };

    if (!validTransitions[booking.status]?.includes(status)) {
      throw new BadRequestException(`لا يمكن تغيير الحالة من ${booking.status} إلى ${status}`);
    }

    const updateData: any = { status };

    if (status === BookingStatus.ACTIVE) {
      // Reserve tool units when becoming active
      for (const item of booking.bookingItems) {
        if (item.toolUnitId) {
          const toolUnit = await this.prisma.toolUnit.findUnique({ where: { id: item.toolUnitId } });
          if (toolUnit?.status !== 'AVAILABLE' && toolUnit?.status !== 'RENTED') {
            throw new BadRequestException(`وحدة الأداة ${item.tool?.name} غير متاحة`);
          }
          await this.prisma.toolUnit.update({
            where: { id: item.toolUnitId },
            data: { status: 'RENTED' },
          });
        }
      }
    }

    if (status === BookingStatus.RETURNED || status === BookingStatus.CANCELLED) {
      // Release tool units
      for (const item of booking.bookingItems) {
        if (item.toolUnitId) {
          await this.prisma.toolUnit.update({
            where: { id: item.toolUnitId },
            data: { status: 'AVAILABLE' },
          });
        }
      }
      if (status === BookingStatus.CANCELLED) {
        updateData.cancelledAt = new Date();
        updateData.cancelledByUserId = userId;
      }
    }

    if (status === BookingStatus.COMPLETED) {
      // Could trigger earnings calculation here
    }

    return this.prisma.booking.update({
      where: { id },
      data: updateData,
      include: {
        bookingDelivery: true,
        bookingPackages: { include: { package: true } },
        bookingItems: { include: { tool: true, toolUnit: true, package: true } },
        customer: true,
        technicianAssignment: true,
        payments: true,
      },
    });
  }

  // CANCEL BOOKING - POST /booking/:id/cancel
  async cancel(id: number, cancelReason: CancelReason, cancelledByUserId: number) {
    return this.updateStatus(id, BookingStatus.CANCELLED, cancelledByUserId);
  }

  // PRIVATE HELPERS

  private async recalculateCartTotal(bookingId: number) {
    const items = await this.prisma.bookingItem.findMany({ where: { bookingId } });
    const packages = await this.prisma.bookingPackage.findMany({ where: { bookingId } });

    const itemsTotal = items.reduce((sum, item) => sum + item.priceAtBooking + item.protectionFeeAtBooking, 0);
    const packagesTotal = packages.reduce((sum, pkg) => sum + pkg.packagePriceAtBooking, 0);
    const delivery = await this.prisma.bookingDelivery.findUnique({ where: { bookingId } });
    const deliveryTotal = delivery ? (delivery.deliveryAmount || 0) + (delivery.collectionAmount || 0) : 0;

    const rentalTotal = itemsTotal + packagesTotal + deliveryTotal;

    await this.prisma.booking.update({
      where: { id: bookingId },
      data: { rentalTotal },
    });
  }

  private async calculateRentalTotal(bookingId: number, rentalType: 'HOURLY' | 'DAILY', startTime: Date, endTime: Date) {
    const items = await this.prisma.bookingItem.findMany({ where: { bookingId } });
    const packages = await this.prisma.bookingPackage.findMany({ where: { bookingId } });

    let itemsTotal = 0;
    const hours = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);
    const days = Math.ceil(hours / 24);

    for (const item of items) {
      if (rentalType === 'HOURLY') {
        itemsTotal += item.hourlyPriceAtBooking * Math.max(1, hours);
      } else {
        itemsTotal += item.dailyPriceAtBooking * Math.max(1, days);
      }
      itemsTotal += item.protectionFeeAtBooking;
    }

    const packagesTotal = packages.reduce((sum, pkg) => sum + pkg.packagePriceAtBooking, 0);
    const delivery = await this.prisma.bookingDelivery.findUnique({ where: { bookingId } });
    const deliveryTotal = delivery ? (delivery.deliveryAmount || 0) + (delivery.collectionAmount || 0) : 0;

    return itemsTotal + packagesTotal + deliveryTotal;
  }
}