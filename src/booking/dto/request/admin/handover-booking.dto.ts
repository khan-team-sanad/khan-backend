import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class HandoverItemDto {
  @Type(() => Number)
  @IsInt()
  bookingItemId: number;

  // Only when the admin swaps the copy chosen at confirm (C101)
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  toolUnitId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class HandoverBookingDto {
  // Photo i belongs to items[i] (C69)
  @Transform(({ value }) => parseItems(value, HandoverItemDto))
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  items: HandoverItemDto[];
}

// Shared by the return DTO too
export function parseItems<T>(value: unknown, cls: new () => T) {
  let list = value;
  if (typeof value === 'string') {
    try {
      list = JSON.parse(value);
    } catch {
      return value; // fails @IsArray with a clear validation error
    }
  }
  return Array.isArray(list) ? plainToInstance(cls, list) : list;
}