import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface WevlixSendOtpResponse {
  success: boolean;
  data: {
    messageId: string;
    status: string;
  };
}

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(private readonly configService: ConfigService) { }

  private get apiUrl(): string {
    return this.configService.getOrThrow<string>('OTP_API_URL');
  }

  private get apiKey(): string {
    return this.configService.getOrThrow<string>('OTP_API_KEY');
  }

  // Shared helper for every call to Wevlix.
  // Handles the "no answer at all" case (network failure, timeout).
  private async post(path: string, body: unknown): Promise<Response> {
    const url = `${this.apiUrl}${path}`;
    this.logger.log(`POST ${url}`);

    try {
      return await fetch(url, {
        method: 'POST',
        headers: {
          'X-API-KEY': this.apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      this.logger.error(`Could not reach OTP provider: ${String(err)}`);
      throw new BadGatewayException('خدمة التحقق غير متاحة حالياً');
    }
  }

  async sendOtp(phone: string): Promise<{ messageId: string }> {
    this.logger.log('Sending OTP');

    const response = await this.post('/v1/otp/send', {
      to: phone,
      otpMode: 'generated',
    });

    if (!response.ok) {
      const errorBody = await response.text();
      this.logger.error(`Send OTP failed [${response.status}]: ${errorBody}`);

      if (response.status === 400) {
        throw new BadRequestException('رقم الهاتف غير صالح');
      }
      throw new BadGatewayException('فشل إرسال رمز التحقق، حاول لاحقاً');
    }

    let body: WevlixSendOtpResponse;
    try {
      body = await response.json();
    } catch {
      this.logger.error('Send OTP: response body was not valid JSON');
      throw new BadGatewayException('فشل إرسال رمز التحقق، حاول لاحقاً');
    }

    // Keep this while testing to confirm the response shape
    this.logger.debug(`Send OTP raw response: ${JSON.stringify(body)}`);

    // Wevlix wraps the result: { success, data: { messageId, ... }, meta }
    const messageId = body?.data?.messageId;
    if (!messageId) {
      this.logger.error('Send OTP: no messageId in response');
      throw new BadGatewayException('فشل إرسال رمز التحقق، حاول لاحقاً');
    }

    this.logger.log(`OTP sent, messageId=${messageId}`);
    return { messageId };
  }

  async verifyOtp(messageId: string, code: string): Promise<boolean> {
    this.logger.log(`Verifying OTP for messageId=${messageId}`);

    const response = await this.post('/v1/otp/verify', { messageId, code });

    if (response.ok) {
      this.logger.log(`OTP verified for messageId=${messageId}`);
      return true;
    }

    const errorBody = await response.text();
    // We log the status and body, but never the code the user typed
    this.logger.warn(
      `Verify failed for messageId=${messageId} [${response.status}]: ${errorBody}`,
    );

    if (response.status === 400) {
      throw new BadRequestException('رمز التحقق غير صحيح أو منتهي الصلاحية');
    }
    throw new BadGatewayException('تعذر التحقق من الرمز، حاول لاحقاً');
  }
}