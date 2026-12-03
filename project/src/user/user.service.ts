import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

// Self-service + registration helper. Admin user management lives in src/admin/users.
@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService
  ) { }

  async createUser(d: CreateUserDto) {
    try {
      return await this.prisma.user.create({
        data: { ...d, role: EnumRoles.CUSTOMER },
        omit: { password: true },
      });
    } catch (e) {
      // P2002 = unique constraint failed (phone already exists)
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('الحساب موجود مسبقاً');
      }
      throw e;
    }
  }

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

  async updateName(id: number, d : UpdateUserDto ) {
    await this.findOne(id);

    return this.prisma.user.update({
      where: { id },
      data: { ...d },
      omit: { password: true },
    });
  }



  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.user.delete({
      where: { id },
      omit: { password: true },
    });
  }

  async getById(id: number) {
    return this.findOne(id);
  }


}
