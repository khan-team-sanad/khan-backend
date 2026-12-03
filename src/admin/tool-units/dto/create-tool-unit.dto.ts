import { IsString, IsInt, Min, Max, MaxLength, IsNumber, IsBoolean, ValidateIf } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateToolUnitDto {
  @IsInt()
  @Min(1)
  toolId: number;

  @IsString()
  @MaxLength(50)
  code: string;

  @IsBoolean({ message: 'يجب تحديد ما إذا كانت النسخة مملوكة لمالك (isOwnedByOwner)' })
  isOwnedByOwner: boolean;

  @ValidateIf((o: CreateToolUnitDto) => o.isOwnedByOwner === true)
  @IsInt({ message: 'يجب اختيار المالك' })
  @Min(1)
  ownerId?: number;

  @ValidateIf((o: CreateToolUnitDto) => o.isOwnedByOwner === true)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'نسبة عمولة المالك مطلوبة' })
  @Min(0)
  @Max(100)
  ownerCommissionRate?: number;
}
