import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { CreateUserByAdminDto } from './dto/create-user-byAdmin.js';
import * as bcrypt from 'bcrypt';
import { UpdateUserDto } from './dto/update-user.dto.js';
@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService
  ) { }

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

  async createUserByAdmin(d: CreateUserByAdminDto) {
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
          ...d ,
          password : passwordHash ,
          phone 
        } ,
        omit: { password: true },
      });



  }


  async findAll() {
    return this.prisma.user.findMany({
      omit: { password: true },
    });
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


}
