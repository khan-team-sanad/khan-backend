import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class HandoverItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookingItemId: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  toolUnitId?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class HandoverBookingDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? JSON.parse(value) : value,
  )
  @IsArray({ message: 'قائمة العناصر مطلوبة' })
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => HandoverItemDto)
  items: HandoverItemDto[];
}