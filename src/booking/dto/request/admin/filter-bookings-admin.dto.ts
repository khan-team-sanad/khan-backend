import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { BookingStatus } from '../../../../generated/prisma/client.js';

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
  @Max(50)
  limit?: number = 10;

  @IsOptional()
  @IsEnum(BookingStatus, { message: 'حالة الحجز غير صالحة' })
  status?: BookingStatus;

  @IsOptional()
  @IsString()
  search?: string;
}