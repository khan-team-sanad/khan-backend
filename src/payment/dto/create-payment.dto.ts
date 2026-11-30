import { IsInt, IsOptional, Min, IsEnum, MaxLength, IsDateString } from 'class-validator';
import { PaymentType } from '../../common/enums/payment_type.js';

export class CreatePaymentDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  bookingId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  recipientUserId?: number;

  @IsEnum(PaymentType)
  type: PaymentType;

  @IsInt()
  @Min(0)
  amount: number;

  @IsInt()
  @Min(1)
  createdByAdminId: number;

  @IsOptional()
  @IsDateString()
  createdAt?: string;
}