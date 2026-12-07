import { IsDate, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { DamageLevel } from '../../../../common/enums/damage_Level.js';

// multipart/form-data with one `image` (the return photo of this copy, C69).
export class ReturnBookingItemDto {
  @IsEnum(DamageLevel, { message: 'مستوى الضرر يجب أن يكون NONE أو MINOR أو MAJOR' })
  damageLevel: DamageLevel;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  // Only for COLLECTION returns: when the driver picked the tool up, as he reported it (C53). Defaults to now.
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
