import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module.js';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { SeedModule } from './seed/seed.module.js';
import { UserModule } from './user/user.module.js';
import { CacheModule } from '@nestjs/cache-manager';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { OtpModule } from './otp/otp.module.js';
import { CategoryModule } from './category/category.module.js';
import { ToolModule } from './tool/tool.module.js';
import { ToolUnitModule } from './tool-unit/tool-unit.module.js';
import { ToolImageModule } from './tool-image/tool-image.module.js';
import { SettingModule } from './setting/setting.module.js';
import { PackageModule } from './package/package.module.js';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    ConfigModule.forRoot({ isGlobal: true }),
    CacheModule.register({ isGlobal: true, ttl: 10_000 }),
    PrismaModule,
    UserModule,
    AuthModule,
    SeedModule,
    OtpModule,
    CategoryModule,
    ToolModule,
    ToolUnitModule,
    ToolImageModule,
    SettingModule,
    PackageModule
  ],
  controllers: [],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule { }
