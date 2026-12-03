import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { DamageLevel } from '../../../../generated/prisma/client.js';
import { parseItems } from './handover-booking.dto.js';

export class ReturnItemDto {
  @Type(() => Number)
  @IsInt()
  bookingItemId: number;

  @IsEnum(DamageLevel)
  damageLevel: DamageLevel;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  // Only when the driver collected the tool (C53). The service rejects it otherwise
  @IsOptional()
  @IsDateString()
  actualReturnTime?: string;
}

export class ReturnBookingDto {
  // Photo i belongs to items[i] (C69)
  @Transform(({ value }) => parseItems(value, ReturnItemDto))
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  items: ReturnItemDto[];
}