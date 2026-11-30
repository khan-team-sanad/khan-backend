import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { LoginDto } from './Dtos/Login.dto.js';
import { CurrentUser } from '../common/decoraters/user.decorater.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { CreateUserDto } from '../user/dto/create-user.dto.js';
import type { Request } from 'express';
import { RolesGuard } from '../common/guards/guards.roles.js';
import { Roles } from '../common/decoraters/roles.decorater.js';
import { EnumRoles } from '../common/enums/enum_Roles.js';
import { Throttle } from '@nestjs/throttler';
import { ForgotPasswordDto } from './Dtos/forgotPasswordDto.js';
import { VerifyOtpDto } from './Dtos/verifyOtpDto.js';
import { RefreshTokenDto } from './Dtos/refreshTokenDto.js';
import { ResetPasswordDto } from './Dtos/resetPassworddto.js';


@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() body: CreateUserDto) {
    return this.authService.register(body);
  }

  @Post('verify-otp')
  verifyOtp(@Body() body: VerifyOtpDto) {
    return this.authService.verifyRegisterOtp(body);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  login(@Body() body: LoginDto, @Req() req: Request) {
    const userAgent = req.headers['user-agent'];
    const rawIp = req.ip || req.socket.remoteAddress || '';
    const ip = rawIp.startsWith('::ffff:') ? rawIp.slice(7) : rawIp;

    return this.authService.login(
      body,
      ip,
      typeof userAgent === 'string' ? userAgent : undefined,
    );
  }

  @Post('refresh')
  refresh(@Body() body: RefreshTokenDto) {
    return this.authService.refresh(body.token);
  }
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.phone);
  }
  
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.phone, dto.otp, dto.newPassword);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  logout(@CurrentUser('sid') sid: number) {
    return this.authService.logout(sid);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout-others')
  logoutOthers(
    @CurrentUser('id') userId: number,
    @CurrentUser('sid') currentSid: number,
  ) {
    return this.authService.logoutOthers(userId, currentSid);
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  getMyActiveSessions(@CurrentUser('id') userId: number) {
    return this.authService.activeSessions(userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Patch('block/:id')
  blockUser(@Param('id', ParseIntPipe) id: number) {
    return this.authService.blockUser(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EnumRoles.ADMIN)
  @Patch('unban/:id')
  unbanUser(@Param('id', ParseIntPipe) id: number) {
    return this.authService.unban(id);
  }
}