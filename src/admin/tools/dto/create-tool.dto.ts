import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { plainToInstance, Transform, Type } from 'class-transformer';
import { ToolUnitStatus } from '../../../generated/prisma/enums.js';

export class CreateToolUnitItemDto {
  @IsString()
  @IsNotEmpty({ message: 'كود النسخة مطلوب' })
  code: string;

  @IsOptional()
  @IsEnum(ToolUnitStatus)
  status?: ToolUnitStatus;

  @IsBoolean({ message: 'يجب تحديد ما إذا كانت النسخة مملوكة لمالك (isOwnedByOwner)' })
  isOwnedByOwner: boolean;

  @ValidateIf((o: CreateToolUnitItemDto) => o.isOwnedByOwner === true)
  @Type(() => Number)
  @IsInt({ message: 'يجب اختيار المالك' })
  @Min(1)
  ownerId?: number;

  @ValidateIf((o: CreateToolUnitItemDto) => o.isOwnedByOwner === true)
  @Type(() => Number)
  @IsNumber({}, { message: 'نسبة عمولة المالك مطلوبة' })
  @Min(0)
  @Max(100)
  ownerCommissionRate?: number;
}

export class CreateToolDto {
  @IsString()
  @IsNotEmpty({ message: 'اسم الأداة مطلوب' })
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  hourlyPrice: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  dailyPrice: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  depositAmount: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  technicianFee: number;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isActive?: boolean;

  @Type(() => Number)
  @IsInt()
  @Min(1, { message: 'عدد النسخ المتاحة يجب أن يكون 1 على الأقل' })
  availableUnits: number;

  @Transform(({ value }) => {
    let parsed = value;
    if (typeof value === 'string') {
      try {
        parsed = JSON.parse(value);
      } catch {
        return value;
      }
    }
    if (Array.isArray(parsed)) {
      return plainToInstance(CreateToolUnitItemDto, parsed);
    }
    return parsed;
  })
  @IsArray({ message: 'يجب إرسال نسخ الأداة كمصفوفة JSON صحيحة' })
  @ArrayMinSize(1, { message: 'يجب إدخال نسخة واحدة على الأقل' })
  @ValidateNested({ each: true })
  units: CreateToolUnitItemDto[];
}