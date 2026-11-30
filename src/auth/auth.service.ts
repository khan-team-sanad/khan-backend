import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './Dtos/Login.dto.js';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { CreateUserDto } from '../user/dto/create-user.dto.js';
import { UserService } from '../user/user.service.js';
import { OtpService } from '../otp/otp.service.js';
import { userStatus } from '../common/enums/user_status.js';
import { VerifyOtpDto } from './Dtos/verifyOtpDto.js';

interface PendingUser {
  firstName: string;
  lastName: string;
  phone: string;
  passwordHash: string;
  messageId: string;
  expiresAt: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  private userPendingRegister: PendingUser[] = [];
  private pendingReset = new Map<
    string,
    { messageId: string; expiresAt: number }
  >();

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly userService: UserService,
    private readonly otpService: OtpService,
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

  // ==================== 1. REGISTER & OTP ====================

  async register(d: CreateUserDto) {
    const phone = this.normaliseNumber(d.phone);

    const existingUser = await this.prisma.user.findUnique({
      where: { phone },
    });
    if (existingUser) {
      throw new ConflictException('الحساب موجود مسبقاً');
    }

    const passwordHash = await bcrypt.hash(d.password, 10);

    this.userPendingRegister = this.userPendingRegister.filter(
      (u) => u.phone !== phone && u.expiresAt > Date.now(),
    );

    const { messageId } = await this.otpService.sendOtp(phone);

    this.userPendingRegister.push({
      firstName: d.firstName,
      lastName: d.lastName,
      phone,
      passwordHash,
      messageId,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    this.logger.log(`Register: pending created, messageId=${messageId}`);

    return {
      message: 'تم إرسال رمز التحقق إلى رقم هاتفك',
      phone,
    };
  }

  async verifyRegisterOtp(d: VerifyOtpDto) {
    const phone = this.normaliseNumber(d.phone);

    const index = this.userPendingRegister.findIndex((u) => u.phone === phone);
    if (index === -1) {
      this.logger.warn(
        'Verify register: no pending request (never created, expired, or server restarted)',
      );
      throw new NotFoundException('لا يوجد طلب تسجيل معلق لهذا الرقم');
    }

    const pending = this.userPendingRegister[index];

    if (pending.expiresAt < Date.now()) {
      this.userPendingRegister.splice(index, 1);
      throw new UnauthorizedException(
        'انتهت صلاحية طلب التسجيل، يرجى المحاولة مجدداً',
      );
    }

    // Returns true, or throws by itself if the code is wrong or expired
    await this.otpService.verifyOtp(pending.messageId, d.otp);

    const existingUser = await this.prisma.user.findUnique({
      where: { phone },
    });
    if (existingUser) {
      this.userPendingRegister.splice(index, 1);
      throw new ConflictException('الحساب موجود مسبقاً');
    }

    const user = await this.userService.createUser({
      firstName: pending.firstName,
      lastName: pending.lastName,
      phone: pending.phone,
      password: pending.passwordHash,
    });

    this.userPendingRegister.splice(index, 1);

    this.logger.log(`Register: user created, id=${user.id}`);

    return {
      message: 'تم تفعيل الحساب وإنشاؤه بنجاح',
      phone: user.phone,
      role: user.role,
    };
  }

  // ==================== 2. LOGIN & TOKENS ====================

  private async validateUser(d: LoginDto) {
    const phone = this.normaliseNumber(d.phone);
    const user = await this.prisma.user.findUnique({
      where: { phone },
    });

    if (!user) {
      throw new UnauthorizedException('رقم الهاتف أو كلمة المرور غير صحيحة');
    }

    const isMatch = await bcrypt.compare(d.password, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('رقم الهاتف أو كلمة المرور غير صحيحة');
    }

    if (user.status === userStatus.BANNED) {
      throw new UnauthorizedException('الحساب محظور ولا يمكنه تسجيل الدخول');
    }

    return user;
  }

  private async signTokens(user: { id: number; role: string }, sid: number) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { id: user.id, role: user.role, sid },
        {
          secret: this.configService.getOrThrow<string>('JWT_SECRET'),
          expiresIn: '10m',
        },
      ),
      this.jwtService.signAsync(
        { id: user.id, sid },
        {
          secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
          expiresIn: '7d',
        },
      ),
    ]);
    return { accessToken, refreshToken };
  }

  private hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private saveRefreshHash(sid: number, token: string) {
    return this.prisma.session.update({
      where: { id: sid },
      data: { refreshTokenHash: this.hash(token) },
    });
  }

  async login(d: LoginDto, ip?: string, info?: string) {
    const user = await this.validateUser(d);

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: '',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        deviceInfo: info,
        ipAddress: ip,
      },
    });

    const tokens = await this.signTokens(user, session.id);
    await this.saveRefreshHash(session.id, tokens.refreshToken);

    return tokens;
  }

  async refresh(refreshToken: string) {
    let payload: { id: number; sid: number };
    try {
      payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('رمز التحديث غير صالح أو منتهي الصلاحية');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('الجلسة منتهية أو تم إلغاؤها');
    }

    if (session.refreshTokenHash !== this.hash(refreshToken)) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException(
        'محاولة استخدام غير مصرح بها، تم إغلاق الجلسة',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.id },
    });

    if (!user || user.status === userStatus.BANNED) {
      throw new UnauthorizedException('الحساب غير صالح');
    }

    const tokens = await this.signTokens(user, session.id);
    await this.saveRefreshHash(session.id, tokens.refreshToken);

    return tokens;
  }

  // ==================== 3. PASSWORD RESET ====================

  async forgotPassword(phoneInput: string) {
    const phone = this.normaliseNumber(phoneInput);

    // Clean out expired entries so the Map doesn't grow forever
    for (const [p, v] of this.pendingReset) {
      if (v.expiresAt <= Date.now()) this.pendingReset.delete(p);
    }

    const user = await this.prisma.user.findUnique({
      where: { phone },
    });

    if (user && user.status !== userStatus.BANNED) {
      const { messageId } = await this.otpService.sendOtp(phone);

      // Save the messageId: reset needs it to verify the code
      this.pendingReset.set(phone, {
        messageId,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });
      this.logger.log(
        `Forgot password: pending created, messageId=${messageId}`,
      );
    } else {
      this.logger.warn(
        'Forgot password: phone not registered or user banned, nothing sent',
      );
    }

    // Same answer whether the phone exists or not
    return {
      message: 'إذا كان الرقم مسجلاً، سيتم إرسال رمز التحقق',
    };
  }

  async resetPassword(phoneInput: string, otp: string, newPassword: string) {
    const phone = this.normaliseNumber(phoneInput);
    const pending = this.pendingReset.get(phone);

    if (!pending) {
      this.logger.warn(
        'Reset: no pending request (never sent, server restarted, or phone format differs)',
      );
      throw new BadRequestException('رمز التحقق غير صحيح أو منتهي الصلاحية');
    }

    if (pending.expiresAt < Date.now()) {
      this.logger.warn('Reset: pending request expired');
      this.pendingReset.delete(phone);
      throw new BadRequestException('رمز التحقق غير صحيح أو منتهي الصلاحية');
    }

    this.logger.log(`Reset: verifying with messageId=${pending.messageId}`);

    // Returns true, or throws by itself if the code is wrong or expired
    await this.otpService.verifyOtp(pending.messageId, otp);

    // The code is used up at Wevlix, so remove the pending entry now
    this.pendingReset.delete(phone);

    const user = await this.prisma.user.findUnique({
      where: { phone },
    });
    if (!user) {
      throw new NotFoundException('المستخدم غير موجود');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { password: passwordHash }, 
      }),
      this.prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    this.logger.log(`Reset: password changed for user id=${user.id}`);

    return {
      message: 'تم تغيير كلمة المرور بنجاح، يرجى تسجيل الدخول مجدداً',
    };
  }

  // ==================== 4. BAN & SESSIONS ====================

  async blockUser(userId: number) {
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

  async logout(sid: number) {
    const session = await this.prisma.session.findUnique({
      where: { id: sid },
    });

    if (!session || session.revokedAt !== null) {
      throw new UnauthorizedException('الجلسة غير صالحة أو مسجل خروجها مسبقاً');
    }

    await this.prisma.session.update({
      where: { id: sid },
      data: { revokedAt: new Date() },
    });

    return { message: 'تم تسجيل الخروج بنجاح' };
  }

  async logoutOthers(userId: number, currentSid: number) {
    await this.prisma.session.updateMany({
      where: { userId, id: { not: currentSid }, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return { message: 'تم تسجيل الخروج من جميع الأجهزة الأخرى' };
  }

  async activeSessions(userId: number) {
    return this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        deviceInfo: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}