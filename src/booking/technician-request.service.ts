import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  BookingStatus,
  Prisma,
  TechnicianAssignmentStatus,
} from '../generated/prisma/client.js';
import { BookingConfigService } from './booking-config.service.js';
import {
  myTechnicianAssignmentSelect,
  openTechnicianRequestSelect,
} from './booking.select.js';

@Injectable()
export class TechnicianRequestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: BookingConfigService,
  ) {}

  getAvailableTechnicianRequests(technicianId: number) {
    return this.prisma.technicianAssignment.findMany({
      where: this.openRequestsFor(technicianId),
      select: openTechnicianRequestSelect,
      orderBy: { createdAt: 'asc' },
    });
  }

  getMyTechnicianAssignments(technicianId: number) {
    return this.prisma.technicianAssignment.findMany({
      where: { technicianId },
      select: myTechnicianAssignmentSelect,
      orderBy: { acceptedAt: 'desc' },
    });
  }

  // First technician to accept wins: the update only succeeds while the request is still open.
  async acceptTechnicianRequest(technicianId: number, bookingId: number) {
    const request = await this.prisma.technicianAssignment.findFirst({
      where: { bookingId, ...this.openRequestsFor(technicianId) },
      select: { id: true },
    });

    if (!request) {
      throw new NotFoundException('طلب الفني غير متاح للقبول');
    }

    const { count } = await this.prisma.technicianAssignment.updateMany({
      where: { id: request.id, status: TechnicianAssignmentStatus.OPEN, technicianId: null },
      data: {
        technicianId,
        status: TechnicianAssignmentStatus.ACCEPTED,
        acceptedAt: new Date(),
      },
    });

    if (count === 0) {
      throw new ConflictException('تم قبول هذا الطلب من فني آخر');
    }

    return this.prisma.technicianAssignment.findUnique({
      where: { id: request.id },
      select: myTechnicianAssignmentSelect,
    });
  }

  private openRequestsFor(technicianId: number): Prisma.TechnicianAssignmentWhereInput {
    return {
      status: TechnicianAssignmentStatus.OPEN,
      technicianId: null,
      createdAt: { lte: this.config.technicianVisibleBefore() },
      booking: {
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.ACTIVE] },
        customerId: { not: technicianId },
      },
    };
  }
}
