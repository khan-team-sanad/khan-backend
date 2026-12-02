import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { DamageLevel } from '../../../../generated/prisma/client.js';

export class ReturnItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookingItemId: number;

  @IsEnum(DamageLevel, { message: 'مستوى الضرر غير صالح' })
  damageLevel: DamageLevel;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsDateString({}, { message: 'وقت الإرجاع الفعلي غير صالح' })
  actualReturnTime?: string;
}

export class ReturnBookingDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? JSON.parse(value) : value,
  )
  @IsArray({ message: 'قائمة العناصر مطلوبة' })
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReturnItemDto)
  items: ReturnItemDto[];
}