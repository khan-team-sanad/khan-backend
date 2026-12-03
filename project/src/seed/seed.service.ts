import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';
import { userStatus } from '../common/enums/user_status.js';
import { SettingKey } from '../booking/booking-config.service.js';

@Injectable()
export class SeedService implements OnModuleInit {
  private readonly adminPhone = '+963988133299';

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    await this.seed();
    await this.ensureDefaultSettings();
  }

  // Runs on every start so new settings reach databases that were seeded earlier.
  // Existing values are never overwritten.
  async ensureDefaultSettings() {
    const admin = await this.prisma.user.findUniqueOrThrow({
      where: { phone: this.adminPhone },
    });

    const defaultSettings = [
      { key: SettingKey.PROTECTION_FEE_PERCENT, value: 10 },
      { key: SettingKey.TECHNICIAN_COMMISSION_PERCENT, value: 80 },
      { key: SettingKey.PRICE_PER_KM, value: 1000 },
      { key: SettingKey.MINIMUM_DELIVERY_FEE, value: 5000 },
    ];

    // The grace period now lives in env (C31) and partial minor-damage charges no longer exist (C23).
    await this.prisma.setting.deleteMany({
      where: { key: { in: ['GRACE_PERIOD_MINUTES', 'MINOR_DAMAGE_PERCENT'] } },
    });

    for (const setting of defaultSettings) {
      await this.prisma.setting.upsert({
        where: { key: setting.key },
        update: {},
        create: {
          key: setting.key,
          value: setting.value,
          updatedByAdminId: admin.id,
        },
      });
    }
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
    const defaultPassword = await bcrypt.hash('123456784', 10);

    // 1. المستخدمون (Admin + Customer + Owner)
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
          password: defaultPassword,
          role: 'CUSTOMER',
          status: userStatus.ACTIVE,
        },
        {
          firstName: 'كريم',
          lastName: 'المصري',
          phone: '+963933333333',
          password: defaultPassword,
          role: 'OWNER',
          status: userStatus.ACTIVE,
        },
      ],
      skipDuplicates: true,
    });

    // 2. الأقسام (2 Categories)
    const constructionCategory = await this.prisma.category.upsert({
      where: { name: 'معدات البناء والحفر' },
      update: {},
      create: {
        name: 'معدات البناء والحفر',
        description: 'مثاقب، مطارق تكسير، ومعدات أعمال البناء الثقيلة والخفيفة',
      },
    });

    const carpentryCategory = await this.prisma.category.upsert({
      where: { name: 'معدات النجارة والحدادة' },
      update: {},
      create: {
        name: 'معدات النجارة والحدادة',
        description: 'مناشير كهربائية، جلاخات، وأدوات قص وتشكيل الأخشاب والمعادن',
      },
    });

    // 3. الأدوات (2 Tools - كمية 1 لكل أداة ومملوكة للشركة)
    await this.prisma.tool.create({
      data: {
        name: 'مثقاب كهربائي مطرقي 800 واط',
        description: 'مثقاب احترافي للحفر في الخرسانة والمعادن مع حقيبة كاملة',
        categoryId: constructionCategory.id,
        hourlyPrice: 5000,
        dailyPrice: 25000,
        depositAmount: 50000,
        technicianFee: 10000,
        isActive: true,
        units: {
          create: [
            {
              code: 'COMP-DRILL-01',
              ownerId: null,
            },
          ],
        },
        images: {
          create: [
            {
              imageUrl: 'uploads/tools/default-drill.jpg',
              isPrimary: true,
            },
          ],
        },
      },
    });

    await this.prisma.tool.create({
      data: {
        name: 'منشار دائري كهربائي 1400 واط',
        description: 'منشار دقيق لقص الألواح الخشبية بزاوية قابلة للتعديل',
        categoryId: carpentryCategory.id,
        hourlyPrice: 6000,
        dailyPrice: 30000,
        depositAmount: 60000,
        technicianFee: 12000,
        isActive: true,
        units: {
          create: [
            {
              code: 'COMP-SAW-01',
              ownerId: null,
            },
          ],
        },
        images: {
          create: [
            {
              imageUrl: 'uploads/tools/default-saw.jpg',
              isPrimary: true,
            },
          ],
        },
      },
    });

    console.log('Seeded successfully');
  }
}
