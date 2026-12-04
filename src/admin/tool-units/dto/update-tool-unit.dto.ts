import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateToolUnitDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code?: string;

  @IsOptional()
  @IsBoolean({ message: 'يجب تحديد ما إذا كانت النسخة مملوكة لمالك (isOwnedByOwner)' })
  isOwnedByOwner?: boolean;

  @ValidateIf((o: UpdateToolUnitDto) => o.isOwnedByOwner === true)
  @Type(() => Number)
  @IsInt({ message: 'يجب اختيار المالك' })
  @Min(1)
  ownerId?: number;

  @ValidateIf((o: UpdateToolUnitDto) => o.isOwnedByOwner === true)
  @Type(() => Number)
  @IsNumber({}, { message: 'نسبة عمولة المالك مطلوبة' })
  @Min(0)
  @Max(100)
  ownerCommissionRate?: number;
}
