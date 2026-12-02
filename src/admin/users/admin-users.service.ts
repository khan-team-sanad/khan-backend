import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { userStatus } from '../../common/enums/user_status.js';
import { CreateUserByAdminDto } from './dto/create-user-by-admin.dto.js';
import { FilterUsersDto } from './dto/filter-users.dto.js';

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) { }

  private normaliseNumber(phone: string): string {
    const cleaned = phone.trim();

    if (cleaned.startsWith('00963')) {
      return '+963' + cleaned.slice(5);
    }

    if (cleaned.startsWith('09')) {
      return '+963' + cleaned.slice(1);
    }

    return cleaned;
  }

  // POST /admin/users (owner / technician / admin accounts)
  async create(d: CreateUserByAdminDto) {
    const phone = this.normaliseNumber(d.phone);

    const existingUser = await this.prisma.user.findUnique({
      where: { phone },
    });
    if (existingUser) {
      throw new ConflictException('الحساب موجود مسبقاً');
    }

    const passwordHash = await bcrypt.hash(d.password, 10);

    return await this.prisma.user.create({
      data: {
        ...d,
        password: passwordHash,
        phone,
      },
      omit: { password: true },
    });
  }

  // GET /admin/users?role=OWNER — newest first (also feeds the owner dropdown on unit creation)
  async findAll(q: FilterUsersDto) {
    return this.prisma.user.findMany({
      where: q.role ? { role: q.role } : undefined,
      orderBy: { createdAt: 'desc' },
      omit: { password: true },
    });
  }

  // GET /admin/users/:id
  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      omit: { password: true },
    });

    if (!user) {
      throw new NotFoundException(`User with ID #${id} not found`);
    }

    return user;
  }

  // PATCH /admin/users/:id/block — bans the user and revokes all sessions
  async block(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException(`المستخدم صاحب المعرف ${userId} غير موجود`);
    }

    const [, banned] = await this.prisma.$transaction([
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { status: userStatus.BANNED },
        omit: { password: true },
      }),
    ]);

    return {
      banned,
      message: 'تم حظر المستخدم بنجاح',
    };
  }

  // PATCH /admin/users/:id/unban
  async unban(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });
    if (!user) {
      throw new NotFoundException(`المستخدم صاحب المعرف ${id} غير موجود`);
    }

    const active = await this.prisma.user.update({
      where: { id },
      data: { status: userStatus.ACTIVE },
      omit: { password: true },
    });

    return {
      active,
      message: 'تم رفع الحظر بنجاح',
    };
  }
}
