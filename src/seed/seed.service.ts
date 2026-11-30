import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';
import { userStatus } from '../common/enums/user_status.js';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly adminPhone = '+963988133299';

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    await this.seed();
  }

  async isSeeded(): Promise<boolean> {
    const existingAdmin = await this.prisma.user.findUnique({
      where: { phone: this.adminPhone },
    });
    return !!existingAdmin;
  }

  async seed() {
    if (await this.isSeeded()) {
      return;
    }

    const rawAdminPassword = this.configService.getOrThrow<string>('ADMIN_PASSWORD');
    const adminPassword = await bcrypt.hash(rawAdminPassword, 10);
    const defaultCustomerPassword = await bcrypt.hash('123456784', 10);

    await this.prisma.user.createMany({
      data: [
        {
          firstName: 'تقى',
          lastName: 'بلط',
          phone: this.adminPhone,
          password: adminPassword,
          role: 'ADMIN',
          status: userStatus.ACTIVE,
        },
        {
          firstName: 'سارة',
          lastName: 'الأحمد',
          phone: '+963922222222',
          password: defaultCustomerPassword,
          role: 'CUSTOMER',
          status: userStatus.ACTIVE,
        },
        {
          firstName: 'كريم',
          lastName: 'المصري',
          phone: '+963933333333',
          password: defaultCustomerPassword,
          role: 'CUSTOMER',
          status: userStatus.ACTIVE,
        },
        {
          firstName: 'ليلى',
          lastName: 'الحسن',
          phone: '+963944444444',
          password: defaultCustomerPassword,
          role: 'CUSTOMER',
          status: userStatus.ACTIVE,
        },
      ],
      skipDuplicates: true,
    });

    console.log('Seeded successfully');
  }
}