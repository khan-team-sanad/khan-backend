import { IsEnum, IsInt, IsOptional, IsString, IsDate, Min, ValidateNested, IsArray, IsDateString } from 'class-validator';
import { Type } from 'class-transformer';
import { BookingStatus } from '../../common/enums/booking_status.js';
import { RentalType } from '../../common/enums/rental_type.js';
import { DeliveryMethod } from '../../common/enums/delivery_method.js';
import { ReturnMethod } from '../../common/enums/return_method.js';

class BookingPackageItemDto {
  @IsInt()
  @Min(1)
  packageId: number;

  @IsInt()
  @Min(0)
  packagePriceAtBooking: number;
}

class BookingItemToolDto {
  @IsInt()
  @Min(1)
  toolId: number;

  @IsOptional()
  @IsInt()
  toolUnitId?: number;

  @IsOptional()
  @IsInt()
  packageId?: number;

  @IsInt()
  @Min(0)
  hourlyPriceAtBooking: number;

  @IsInt()
  @Min(0)
  dailyPriceAtBooking: number;

  @IsInt()
  @Min(0)
  priceAtBooking: number;

  @IsInt()
  @Min(0)
  depositAmountAtBooking: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  protectionFeeAtBooking?: number = 0;
}

class BookingDeliveryDto {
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

export class CreateBookingDto {
  @IsInt()
  @Min(1)
  customerId: number;

  @IsEnum(RentalType)
  rentalType: RentalType;

  @IsDateString()
  startTime: string;

  @IsDateString()
  endTime: string;

  @IsEnum(DeliveryMethod)
  deliveryMethod: DeliveryMethod;

  @IsEnum(ReturnMethod)
  returnMethod: ReturnMethod;

  @IsInt()
  @Min(0)
  rentalTotal: number;

  @ValidateNested()
  @Type(() => BookingDeliveryDto)
  delivery: BookingDeliveryDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BookingPackageItemDto)
  packages?: BookingPackageItemDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BookingItemToolDto)
  items?: BookingItemToolDto[];
}