import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { createKeyv } from '@keyv/redis';
import { AuthModule } from './auth/auth.module.js';
import { SeedModule } from './seed/seed.module.js';
import { UserModule } from './user/user.module.js';
import { CacheModule } from '@nestjs/cache-manager';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { OtpModule } from './otp/otp.module.js';
import { CategoryModule } from './category/category.module.js';
import { ToolModule } from './tool/tool.module.js';
import { PackageModule } from './package/package.module.js';
import { AdminModule } from './admin/admin.module.js';
import { BookingModule } from './booking/booking.module.js';
import { TechnicianAssignmentModule } from './technician-assignment/technician-assignment.module.js';
import { PaymentModule } from './payment/payment.module.js';
import { OwnerEarningModule } from './owner-earning/owner-earning.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    ConfigModule.forRoot({ isGlobal: true }),
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('REDIS_HOST', 'localhost');
        const port = config.get<string>('REDIS_PORT', '6379');
        const password = config.get<string>('REDIS_PASSWORD');
        const auth = password ? `:${encodeURIComponent(password)}@` : '';

        return {
          stores: [createKeyv(`redis://${auth}${host}:${port}`, { namespace: 'khan' })],
          ttl: Number(config.get('CACHE_TTL_SECONDS', 3600)) * 1000,
        };
      },
    }),
    PrismaModule,
    UserModule,
    AuthModule,
    SeedModule,
    OtpModule,
    CategoryModule,
    ToolModule,
    PackageModule,
    AdminModule,
    BookingModule,
    TechnicianAssignmentModule,
    PaymentModule,
    OwnerEarningModule,
    NotificationsModule,
  ],
  controllers: [],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule { }
