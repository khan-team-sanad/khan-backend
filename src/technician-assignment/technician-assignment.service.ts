import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTechnicianAssignmentDto } from './dto/create-technician-assignment.dto.js';
import { UpdateTechnicianAssignmentDto } from './dto/update-technician-assignment.dto.js';
import { TechnicianAssignmentStatus } from '../common/enums/technician_assignment_status.js';

@Injectable()
export class TechnicianAssignmentService {
  constructor(private readonly prisma: PrismaService) {}

  // CREATE - POST /technician-assignment
  async create(d: CreateTechnicianAssignmentDto) {
    try {
      // Validate booking exists and doesn't already have assignment
      const booking = await this.prisma.booking.findUnique({
        where: { id: d.bookingId },
        include: { technicianAssignment: true },
      });

      if (!booking) {
        throw new NotFoundException('الحجز غير موجود');
      }

      if (booking.technicianAssignment) {
        throw new ConflictException('هذا الحجز لديه تعيين فني بالفعل');
      }

      return await this.prisma.technicianAssignment.create({
        data: d,
        include: { booking: true, technician: true },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('التعيين موجود مسبقاً');
      }
      throw e;
    }
  }

  // GET ALL - GET /technician-assignment
  async findAll() {
    return this.prisma.technicianAssignment.findMany({
      include: { booking: true, technician: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET BY ID - GET /technician-assignment/:id
  async findOne(id: number) {
    const assignment = await this.prisma.technicianAssignment.findUnique({
      where: { id },
      include: { booking: true, technician: true },
    });

    if (!assignment) {
      throw new NotFoundException(`TechnicianAssignment with ID #${id} not found`);
    }

    return assignment;
  }

  // GET BY TECHNICIAN - GET /technician-assignment/technician/:technicianId
  async findByTechnician(technicianId: number) {
    return this.prisma.technicianAssignment.findMany({
      where: { technicianId },
      include: { booking: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET BY BOOKING - GET /technician-assignment/booking/:bookingId
  async findByBooking(bookingId: number) {
    return this.prisma.technicianAssignment.findUnique({
      where: { bookingId },
      include: { booking: true, technician: true },
    });
  }

  // UPDATE - PATCH /technician-assignment/:id
  async update(id: number, d: UpdateTechnicianAssignmentDto) {
    await this.findOne(id);

    try {
      return await this.prisma.technicianAssignment.update({
        where: { id },
        data: { ...d },
        include: { booking: true, technician: true },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('التعيين موجود مسبقاً');
      }
      throw e;
    }
  }

  // UPDATE STATUS - PATCH /technician-assignment/:id/status
  async updateStatus(id: number, status: TechnicianAssignmentStatus) {
    const assignment = await this.findOne(id);

    // Validate status transitions
    const validTransitions: Record<TechnicianAssignmentStatus, TechnicianAssignmentStatus[]> = {
      [TechnicianAssignmentStatus.OPEN]: [TechnicianAssignmentStatus.ACCEPTED, TechnicianAssignmentStatus.CANCELLED],
      [TechnicianAssignmentStatus.ACCEPTED]: [TechnicianAssignmentStatus.COMPLETED, TechnicianAssignmentStatus.CANCELLED],
      [TechnicianAssignmentStatus.COMPLETED]: [],
      [TechnicianAssignmentStatus.CANCELLED]: [],
    };

    if (!validTransitions[assignment.status]?.includes(status)) {
      throw new BadRequestException(`لا يمكن تغيير الحالة من ${assignment.status} إلى ${status}`);
    }

    const updateData: any = { status };

    if (status === TechnicianAssignmentStatus.ACCEPTED) {
      updateData.acceptedAt = new Date();
    }

    if (status === TechnicianAssignmentStatus.COMPLETED) {
      updateData.completedAt = new Date();
    }

    if (status === TechnicianAssignmentStatus.CANCELLED) {
      // Could add cancellation reason here
    }

    return this.prisma.technicianAssignment.update({
      where: { id },
      data: updateData,
      include: { booking: true, technician: true },
    });
  }

  // ASSIGN TECHNICIAN - POST /technician-assignment/:id/assign
  async assignTechnician(id: number, technicianId: number) {
    const assignment = await this.findOne(id);

    if (assignment.technicianId) {
      throw new BadRequestException('هذا التعيين له فني بالفعل');
    }

    // Verify technician exists and has TECHNICIAN role
    const technician = await this.prisma.user.findUnique({ where: { id: technicianId } });
    if (!technician || technician.role !== 'TECHNICIAN') {
      throw new BadRequestException('المستخدم المحدد ليس فنياً');
    }

    return this.prisma.technicianAssignment.update({
      where: { id },
      data: { technicianId },
      include: { booking: true, technician: true },
    });
  }

  // REMOVE - DELETE /technician-assignment/:id
  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.technicianAssignment.delete({ where: { id } });
  }
}