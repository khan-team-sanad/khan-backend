import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateInspectionDto } from './dto/create-inspection.dto.js';
import { UpdateInspectionDto } from './dto/update-inspection.dto.js';

@Injectable()
export class InspectionService {
  constructor(private readonly prisma: PrismaService) {}

  // CREATE HANDOVER INSPECTION - POST /inspection/handover
  async createHandover(d: CreateInspectionDto) {
    try {
      // Validate bookingItem exists and doesn't have inspection yet
      const bookingItem = await this.prisma.bookingItem.findUnique({
        where: { id: d.bookingItemId },
        include: { inspection: true, booking: true },
      });

      if (!bookingItem) {
        throw new NotFoundException('عنصر الحجز غير موجود');
      }

      if (bookingItem.inspection) {
        throw new ConflictException('هذا العنصر لديه فحص مسبقاً');
      }

      return await this.prisma.inspection.create({
        data: {
          bookingItemId: d.bookingItemId,
          handoverImageUrl: d.handoverImageUrl,
          handoverNotes: d.handoverNotes,
          handoverAdminId: d.handoverAdminId,
          handoverAt: new Date(),
        },
        include: {
          bookingItem: { include: { tool: true, toolUnit: true, booking: true } },
          handoverAdmin: true,
        },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الفحص موجود مسبقاً');
      }
      throw e;
    }
  }

  // CREATE RETURN INSPECTION (update existing) - PATCH /inspection/:id/return
  async createReturn(id: number, d: UpdateInspectionDto) {
    const inspection = await this.findOne(id);

    if (inspection.returnImageUrl || inspection.returnAt) {
      throw new BadRequestException('فحص الاسترجاع موجود بالفعل');
    }

    return this.prisma.inspection.update({
      where: { id },
      data: {
        returnImageUrl: d.returnImageUrl,
        returnNotes: d.returnNotes,
        returnAdminId: d.returnAdminId,
        returnAt: new Date(),
      },
      include: {
        bookingItem: { include: { tool: true, toolUnit: true, booking: true } },
        handoverAdmin: true,
        returnAdmin: true,
      },
    });
  }

  // GET ALL INSPECTIONS - GET /inspection
  async findAll() {
    return this.prisma.inspection.findMany({
      include: {
        bookingItem: { include: { tool: true, toolUnit: true, booking: { include: { customer: true } } } },
        handoverAdmin: true,
        returnAdmin: true,
      },
      orderBy: { handoverAt: 'desc' },
    });
  }

  // GET BY ID - GET /inspection/:id
  async findOne(id: number) {
    const inspection = await this.prisma.inspection.findUnique({
      where: { id },
      include: {
        bookingItem: { include: { tool: true, toolUnit: true, booking: { include: { customer: true } } } },
        handoverAdmin: true,
        returnAdmin: true,
      },
    });

    if (!inspection) {
      throw new NotFoundException(`Inspection with ID #${id} not found`);
    }

    return inspection;
  }

  // GET BY BOOKING ITEM - GET /inspection/booking-item/:bookingItemId
  async findByBookingItem(bookingItemId: number) {
    return this.prisma.inspection.findUnique({
      where: { bookingItemId },
      include: {
        bookingItem: { include: { tool: true, toolUnit: true, booking: true } },
        handoverAdmin: true,
        returnAdmin: true,
      },
    });
  }

  // GET HANDOVER INSPECTIONS - GET /inspection/handover
  async findHandoverInspections() {
    return this.prisma.inspection.findMany({
      where: { returnAt: null },
      include: {
        bookingItem: { include: { tool: true, toolUnit: true, booking: { include: { customer: true } } } },
        handoverAdmin: true,
      },
      orderBy: { handoverAt: 'desc' },
    });
  }

  // GET RETURN INSPECTIONS - GET /inspection/return
  async findReturnInspections() {
    return this.prisma.inspection.findMany({
      where: { returnAt: { not: null } },
      include: {
        bookingItem: { include: { tool: true, toolUnit: true, booking: { include: { customer: true } } } },
        handoverAdmin: true,
        returnAdmin: true,
      },
      orderBy: { returnAt: 'desc' },
    });
  }

  // UPDATE - PATCH /inspection/:id
  async update(id: number, d: UpdateInspectionDto) {
    await this.findOne(id);

    try {
      return await this.prisma.inspection.update({
        where: { id },
        data: { ...d },
        include: {
          bookingItem: { include: { tool: true, toolUnit: true, booking: true } },
          handoverAdmin: true,
          returnAdmin: true,
        },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الفحص موجود مسبقاً');
      }
      throw e;
    }
  }

  // DELETE - DELETE /inspection/:id
  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.inspection.delete({ where: { id } });
  }
}