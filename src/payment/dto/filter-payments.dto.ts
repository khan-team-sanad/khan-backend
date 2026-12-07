// dto/filter-payments.dto.ts
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { PaymentType } from '../../common/enums/payment_type.js';

export class FilterPaymentsDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number = 20;

  @IsOptional() @IsEnum(PaymentType)
  type?: PaymentType;

  @IsOptional() @Type(() => Number) @IsInt()
  bookingId?: number;

  @IsOptional() @Type(() => Number) @IsInt()
  recipientUserId?: number;

  @IsOptional() @IsDateString()
  from?: string;

  @IsOptional() @IsDateString()
  to?: string;
}