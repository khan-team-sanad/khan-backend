import { IsEnum } from 'class-validator';
import { CancelReason } from '../../../../generated/prisma/client.js';

export class AdminCancelBookingDto {
  @IsEnum(CancelReason, { message: 'سبب الإلغاء غير صالح' })
  cancelReason: CancelReason;
}