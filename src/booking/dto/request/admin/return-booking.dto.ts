import { IsDate, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, IsArray, ArrayMinSize, ValidateNested } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { DamageLevel } from '../../../../common/enums/damage_Level.js';
import { parseItems } from './handover-booking.dto.js';

export class ReturnItemDto {
  @Type(() => Number)
  @IsInt()
  bookingItemId: number;

  @IsEnum(DamageLevel, { message: 'مستوى الضرر يجب أن يكون NONE أو MINOR أو MAJOR' })
  damageLevel: DamageLevel;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

// One return for every copy still out. Photo i belongs to items[i].
export class ReturnBookingDto {
  @Transform(({ value }) => parseItems(value, ReturnItemDto))
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  items: ReturnItemDto[];

  // Only for COLLECTION returns: when the driver picked the tools up (C53). Defaults to now.
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  actualReturnTime?: Date;
}

// A copy that will not come back (lost or stolen, C25, C26). An evidence photo is optional.
export class MarkItemLostDto {
  @IsString()
  @IsNotEmpty({ message: 'يجب توثيق ملاحظات الفقدان أو السرقة' })
  @MaxLength(1000)
  notes: string;
}
