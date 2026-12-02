import { IsString, IsOptional, IsInt, Min, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateBookingDeliveryDto {
  @IsInt()
  @Min(1)
  bookingId: number;

  @IsString()
  @MaxLength(500)
  addressText: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 7 })
  latitude: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 7 })
  longitude: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  deliveryAmount?: number = 0;

  @IsOptional()
  @IsInt()
  @Min(0)
  collectionAmount?: number = 0;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  driverName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  driverPhone?: string;
}