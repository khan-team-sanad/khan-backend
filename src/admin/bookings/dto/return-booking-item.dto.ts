import { IsDate, IsEnum, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { DamageLevel } from '../../../generated/prisma/client.js';

// multipart/form-data with one `image` (the return photo).
export class ReturnBookingItemDto {
  @IsEnum(DamageLevel, { message: 'مستوى الضرر يجب أن يكون NONE أو MINOR أو MAJOR' })
  damageLevel: DamageLevel;

  @IsOptional()
  @IsString()
  notes?: string;

  // Only for COLLECTION returns: the time the driver picked the tool up. Defaults to now.
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  actualReturnTime?: Date;
}
