import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { BookingStatus } from '../common/enums/booking_status.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { NotificationType } from '../common/enums/notification_type.js';
import { PaymentType } from '../common/enums/payment_type.js';
import { TechnicianAssignmentStatus } from '../common/enums/technician_assignment_status.js';
import { userStatus } from '../common/enums/user_status.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PaymentService } from '../payment/payment.service.js';
import { roundCash, sumBy } from '../booking/booking.pricing.js';
import { technicianShare } from './technician.helpers.js';
import { adminAssignmentSelect, jobSelect, openRequestSelect } from './technician-assignment.select.js';
import {
  FilterAssignmentsAdminDto,
  FilterMyJobsDto,
  FilterOpenRequestsDto,
} from './dto/filter-technician-requests.dto.js';
import { PayTechnicianDto } from './dto/pay-technician.dto.js';

// A request is only worth a technician's time while the booking is still going on.
const LIVE_BOOKING_STATUSES: BookingStatus[] = [BookingStatus.CONFIRMED, BookingStatus.ACTIVE];

@Injectable()
export class TechnicianAssignmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payment: PaymentService,
    private readonly notifications: NotificationsService,
  ) {}

  // ───────────── Technician ─────────────

  // An open request shows up only after handover, while the booking is ACTIVE.
  async getOpenRequests(technicianId: number, q: FilterOpenRequestsDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 10;
    const where = this.openWhere(technicianId);

    const [rows, total] = await Promise.all([
      this.prisma.technicianAssignment.findMany({
        where,
        select: openRequestSelect,
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.technicianAssignment.count({ where }),
    ]);

    return { items: rows.map((r) => this.withShare(r)), total, totalPages: Math.ceil(total / limit) };
  }

  // C1, C8: the first technician to accept gets it, with a single conditional update.
  // C68: a technician can never take a request on a booking he made himself.
  async accept(technicianId: number, id: number) {
    const { count } = await this.prisma.technicianAssignment.updateMany({
      where: { id, ...this.openWhere(technicianId) },
      data: {
        status: TechnicianAssignmentStatus.ACCEPTED,
        technicianId,
        acceptedAt: new Date(),
      },
    });

    if (count === 0) {
      const existing = await this.prisma.technicianAssignment.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!existing) throw new NotFoundException('الطلب غير موجود');
      if (existing.status === TechnicianAssignmentStatus.ACCEPTED) {
        throw new ConflictException('تم أخذ الطلب');
      }
      throw new BadRequestException('هذا الطلب غير متاح للقبول');
    }

    await this.notifyCustomerAccepted(technicianId, id);
    return this.getMyJob(technicianId, id);
  }

  async getMyJobs(technicianId: number, q: FilterMyJobsDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 10;
    const where: Prisma.TechnicianAssignmentWhereInput = {
      technicianId,
      ...(q.status && { status: q.status }),
    };

    const [rows, total] = await Promise.all([
      this.prisma.technicianAssignment.findMany({
        where,
        select: jobSelect,
        orderBy: { acceptedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.technicianAssignment.count({ where }),
    ]);

    return { items: rows.map((r) => this.withShare(r)), total, totalPages: Math.ceil(total / limit) };
  }

  async getMyJob(technicianId: number, id: number) {
    const job = await this.prisma.technicianAssignment.findFirst({
      where: { id, technicianId },
      select: jobSelect,
    });
    if (!job) throw new NotFoundException('الطلب غير موجود');
    return this.withShare(job);
  }

  // C108: the technician finishes only while the tools are out (ACTIVE). If the admin already
  // recorded the return, the job is closed with no pay and this call does nothing.
  async complete(technicianId: number, id: number) {
    const { count } = await this.prisma.technicianAssignment.updateMany({
      where: {
        id,
        technicianId,
        status: TechnicianAssignmentStatus.ACCEPTED,
        booking: { status: BookingStatus.ACTIVE },
      },
      data: { status: TechnicianAssignmentStatus.COMPLETED, completedAt: new Date() },
    });

    if (count === 0) {
      throw new BadRequestException('لا يمكن إتمام المهمة إلا أثناء تسليم الأدوات، وقبل أن تؤكد الإدارة الإرجاع');
    }

    return this.getMyJob(technicianId, id);
  }

  // What he has earned, what is still owed, and what was already paid.
  async getMySummary(technicianId: number) {
    const jobs = await this.prisma.technicianAssignment.findMany({
      where: { technicianId, status: TechnicianAssignmentStatus.COMPLETED },
      select: { technicianFee: true, commissionRateAtBooking: true, paidAt: true },
    });

    const pending = jobs.filter((j) => !j.paidAt);
    const paid = jobs.filter((j) => j.paidAt);
    const shareOf = (list: typeof jobs) =>
      sumBy(list, (j) => technicianShare(j.technicianFee, j.commissionRateAtBooking));

    return {
      completedJobs: jobs.length,
      pending: { count: pending.length, amount: shareOf(pending) },
      paid: { count: paid.length, amount: shareOf(paid) },
    };
  }

  getMyPayouts(technicianId: number, page?: number, limit?: number) {
    return this.payment.findPayouts(technicianId, PaymentType.TECHNICIAN_PAYOUT, page, limit);
  }

  // ───────────── Admin ─────────────

  async findAll(q: FilterAssignmentsAdminDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 10;
    const where: Prisma.TechnicianAssignmentWhereInput = {
      ...(q.status && { status: q.status }),
      ...(q.technicianId && { technicianId: q.technicianId }),
    };

    const [rows, total] = await Promise.all([
      this.prisma.technicianAssignment.findMany({
        where,
        select: adminAssignmentSelect,
        orderBy: { id: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.technicianAssignment.count({ where }),
    ]);

    return { items: rows.map((r) => this.withShare(r)), total, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: number) {
    const row = await this.prisma.technicianAssignment.findUnique({
      where: { id },
      select: adminAssignmentSelect,
    });
    if (!row) throw new NotFoundException('الطلب غير موجود');
    return this.withShare(row);
  }

  // Who is owed what: completed, unpaid jobs grouped by technician.
  async getBalances() {
    const jobs = await this.prisma.technicianAssignment.findMany({
      where: { status: TechnicianAssignmentStatus.COMPLETED, paidAt: null, technicianId: { not: null } },
      select: {
        technicianFee: true,
        commissionRateAtBooking: true,
        technician: { select: { id: true, firstName: true, lastName: true, phone: true } },
      },
    });

    const balances = new Map<number, { technician: NonNullable<(typeof jobs)[number]['technician']>; pendingCount: number; pendingAmount: number }>();
    for (const job of jobs) {
      const entry = balances.get(job.technician!.id) ?? {
        technician: job.technician!,
        pendingCount: 0,
        pendingAmount: 0,
      };
      entry.pendingCount += 1;
      entry.pendingAmount += technicianShare(job.technicianFee, job.commissionRateAtBooking);
      balances.set(job.technician!.id, entry);
    }

    return [...balances.values()];
  }

  // One transaction: mark the jobs paid and record one TECHNICIAN_PAYOUT movement (C22, C64).
  async pay(adminId: number, dto: PayTechnicianDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      const jobs = await tx.technicianAssignment.findMany({
        where: {
          technicianId: dto.technicianId,
          status: TechnicianAssignmentStatus.COMPLETED,
          paidAt: null,
          ...(dto.assignmentIds && { id: { in: dto.assignmentIds } }),
        },
        select: { id: true, technicianFee: true, commissionRateAtBooking: true },
      });

      if (!jobs.length) {
        throw new BadRequestException('لا توجد مستحقات معلّقة لهذا الفني');
      }
      if (dto.assignmentIds && jobs.length !== new Set(dto.assignmentIds).size) {
        throw new BadRequestException('بعض الطلبات المحددة غير مكتملة أو مدفوعة مسبقاً');
      }

      // Conditional update: a second click pays nobody twice.
      const { count } = await tx.technicianAssignment.updateMany({
        where: { id: { in: jobs.map((j) => j.id) }, paidAt: null },
        data: { paidAt: new Date() },
      });
      if (count !== jobs.length) {
        throw new ConflictException('تغيّرت حالة بعض الطلبات، أعد المحاولة');
      }

      const total = sumBy(jobs, (j) => technicianShare(j.technicianFee, j.commissionRateAtBooking));
      await this.payment.record(tx, null, adminId, [
        { type: PaymentType.TECHNICIAN_PAYOUT, amount: total, recipientUserId: dto.technicianId },
      ]);

      return {
        technicianId: dto.technicianId,
        jobsPaid: count,
        jobsTotal: total,
        paidAmount: roundCash(total),
      };
    });

    if (result.paidAmount > 0) {
      await this.notifications.createNotification(dto.technicianId, {
        type: NotificationType.PAYOUT_RECORDED,
        title: 'تم تسجيل الدفعة',
        message: `تم تسجيل دفعة بقيمة ${result.paidAmount} لحسابك.`,
        data: {
          recipientUserId: dto.technicianId,
          paymentType: PaymentType.TECHNICIAN_PAYOUT,
          amount: result.paidAmount,
          jobsPaid: result.jobsPaid,
        },
      });
    }

    return result;
  }

  // C90: an accepted technician who never showed up. After the admin bans him, the request goes back
  // to the open list so another technician can take it.
  async reopen(id: number) {
    const { count } = await this.prisma.technicianAssignment.updateMany({
      where: {
        id,
        status: TechnicianAssignmentStatus.ACCEPTED,
        booking: { status: { in: LIVE_BOOKING_STATUSES } },
      },
      data: { status: TechnicianAssignmentStatus.OPEN, technicianId: null, acceptedAt: null },
    });

    if (count === 0) {
      throw new BadRequestException('يمكن إعادة فتح الطلبات المقبولة فقط لحجز ما زال قائماً');
    }

    await this.publishVisibleRequests({ id, resend: true });
    return this.findOne(id);
  }

  // Visible means the same rule as the open list: the booking has been handed over.
  // resend is for a request that was accepted and then opened again.
  async publishVisibleRequests(scope?: { id?: number; bookingId?: number; resend?: boolean }) {
    const assignments = await this.prisma.technicianAssignment.findMany({
      where: {
        ...(scope?.id && { id: scope.id }),
        ...(scope?.bookingId && { bookingId: scope.bookingId }),
        status: TechnicianAssignmentStatus.OPEN,
        technicianId: null,
        booking: { status: BookingStatus.ACTIVE },
      },
      select: {
        id: true,
        technicianFee: true,
        booking: { select: { id: true, code: true, customerId: true } },
      },
    });

    for (const assignment of assignments) {
      if (!scope?.resend) {
        const sent = await this.prisma.notification.findFirst({
          where: {
            type: NotificationType.TECHNICIAN_REQUEST_AVAILABLE,
            data: { path: ['assignmentId'], equals: assignment.id },
          },
          select: { id: true },
        });
        if (sent) continue;
      }

      const technicians = await this.prisma.user.findMany({
        where: {
          role: EnumRoles.TECHNICIAN,
          status: userStatus.ACTIVE,
          id: { not: assignment.booking.customerId },
        },
        select: { id: true },
      });
      if (technicians.length === 0) continue;

      await this.notifications.notifyMany(
        technicians.map((technician) => technician.id),
        {
          type: NotificationType.TECHNICIAN_REQUEST_AVAILABLE,
          title: 'طلب فني متاح',
          message: `طلب فني جديد للحجز ${assignment.booking.code}.`,
          data: {
            assignmentId: assignment.id,
            bookingId: assignment.booking.id,
            bookingCode: assignment.booking.code,
            technicianFee: assignment.technicianFee,
          },
        },
      );
    }
  }

  private async notifyCustomerAccepted(technicianId: number, assignmentId: number) {
    const [assignment, technician] = await Promise.all([
      this.prisma.technicianAssignment.findUniqueOrThrow({
        where: { id: assignmentId },
        select: {
          id: true,
          status: true,
          booking: { select: { id: true, code: true, customerId: true } },
        },
      }),
      this.prisma.user.findUnique({
        where: { id: technicianId },
        select: { firstName: true, lastName: true },
      }),
    ]);
    const technicianName = technician ? `${technician.firstName} ${technician.lastName}` : 'الفني';

    await this.notifications.createNotification(assignment.booking.customerId, {
      type: NotificationType.TECHNICIAN_ACCEPTED,
      title: 'تم قبول طلب الفني',
      message: `قبل ${technicianName} طلب الفني الخاص بحجزك.`,
      data: {
        assignmentId: assignment.id,
        bookingId: assignment.booking.id,
        bookingCode: assignment.booking.code,
        technicianId,
        technicianName,
        status: assignment.status,
      },
    });
  }

  // Open requests a technician can see after handover.
  // The customer exclusion is per technician, so the admin total does not apply it.
  countOpenRequests() {
    return this.prisma.technicianAssignment.count({
      where: {
        status: TechnicianAssignmentStatus.OPEN,
        technicianId: null,
        booking: { status: BookingStatus.ACTIVE },
      },
    });
  }

  // ───────────── Helpers ─────────────

  private openWhere(technicianId: number): Prisma.TechnicianAssignmentWhereInput {
    return {
      status: TechnicianAssignmentStatus.OPEN,
      technicianId: null,
      booking: {
        customerId: { not: technicianId },
        status: BookingStatus.ACTIVE,
      },
    };
  }

  // Decimal → number, plus the technician's own share of the fee (C64).
  // booking.bookingItems stays the field the client already reads, and holds only the chosen tools.
  private withShare<
    T extends {
      technicianFee: number;
      commissionRateAtBooking: Prisma.Decimal;
      tools?: { tool: { id: number; name: string } }[];
      booking?: object;
    },
  >(row: T) {
    const { tools, ...rest } = row;
    const bookingItems = (tools ?? []).map((entry) => ({ tool: entry.tool }));

    return {
      ...rest,
      commissionRateAtBooking: Number(row.commissionRateAtBooking),
      technicianShare: technicianShare(row.technicianFee, row.commissionRateAtBooking),
      ...(row.booking ? { booking: { ...row.booking, bookingItems } } : {}),
    };
  }
}
