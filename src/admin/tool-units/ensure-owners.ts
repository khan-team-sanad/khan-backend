import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { EnumRoles } from '../../common/enums/enum_Roles.js';
import { userStatus } from '../../common/enums/user_status.js';

/**
 * Unit owners must be OWNER. A CUSTOMER picked as owner is promoted to OWNER
 * so the admin can assign tools without a separate “create owner” step.
 */
export async function ensureOwners(prisma: PrismaService, ownerIds: number[]) {
  const ids = [...new Set(ownerIds.filter((id) => id != null))];
  if (ids.length === 0) return;

  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, role: true, status: true, phone: true },
  });

  if (users.length !== ids.length) {
    throw new BadRequestException('أحد المستخدمين المحددين غير موجود');
  }

  const toPromote: number[] = [];
  for (const u of users) {
    if (u.status === userStatus.BANNED) {
      throw new BadRequestException(`الحساب ${u.phone} محظور ولا يمكن جعله مالكاً`);
    }
    if (u.role === EnumRoles.ADMIN || u.role === EnumRoles.TECHNICIAN) {
      throw new BadRequestException(
        `لا يمكن تعيين ${u.phone} مالكاً (دور ${u.role})`,
      );
    }
    if (u.role === EnumRoles.CUSTOMER) {
      toPromote.push(u.id);
    }
  }

  if (toPromote.length > 0) {
    await prisma.user.updateMany({
      where: { id: { in: toPromote }, role: EnumRoles.CUSTOMER },
      data: { role: EnumRoles.OWNER },
    });
  }
}
