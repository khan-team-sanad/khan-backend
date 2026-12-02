import { IsInt, IsOptional, Min, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { EarningStatus } from '../../common/enums/earning_status.js';

export class CreateOwnerEarningDto {
  @IsInt()
  @Min(1)
  ownerId: number;

  @IsInt()
  @Min(1)
  bookingItemId: number;

  @IsInt()
  @Min(0)
  amount: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  commissionRateAtBooking: number;

  @IsOptional()
  @IsEnum(EarningStatus)
  status?: EarningStatus = EarningStatus.PENDING;
}