import { IsDate, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { BookingStatus, DeliveryMethod } from '../../../generated/prisma/client.js';

// Carts (INCART) are never listed to the admin.
const LISTED_STATUSES = Object.values(BookingStatus).filter((s) => s !== BookingStatus.INCART);

export class FilterAdminBookingsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 10;

  @IsOptional()
  @IsIn(LISTED_STATUSES, { message: 'حالة الحجز غير صالحة' })
  status?: BookingStatus;

  @IsOptional()
  @IsEnum(DeliveryMethod, { message: 'طريقة الاستلام غير صالحة' })
  deliveryMethod?: DeliveryMethod;

  // Booking code or customer name / phone.
  @IsOptional()
  @IsString()
  search?: string;

  // Range on the confirmation date.
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}
