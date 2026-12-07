import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDate, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { BookingStatus } from '../../../../common/enums/booking_status.js';
import { DeliveryMethod } from '../../../../common/enums/delivery_method.js';

// Carts (INCART) are never listed to the admin.
const LISTED_STATUSES = Object.values(BookingStatus).filter((s) => s !== BookingStatus.INCART);

export class FilterBookingsAdminDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @IsOptional()
  @IsIn(LISTED_STATUSES, { message: 'حالة الحجز غير صالحة' })
  status?: BookingStatus;

  @IsOptional()
  @IsEnum(DeliveryMethod, { message: 'طريقة الاستلام غير صالحة' })
  deliveryMethod?: DeliveryMethod;

  // Booking code, or the customer's name or phone
  @IsOptional()
  @IsString()
  search?: string;

  // ACTIVE bookings past their end time: the admin calls these customers (C29).
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  overdue?: boolean;

  // ACTIVE bookings ending within this many minutes: reminder calls before the end (C29).
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  endingWithinMinutes?: number;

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
