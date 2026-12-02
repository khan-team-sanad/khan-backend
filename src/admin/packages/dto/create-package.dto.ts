import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { BadRequestException } from '@nestjs/common';

export class PackageToolItemDto {
  @Type(() => Number)
  @IsInt({ message: 'معرّف الأداة يجب أن يكون رقماً صحيحاً' })
  @Min(1)
  toolId: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'الكمية يجب أن تكون رقماً صحيحاً' })
  @Min(1, { message: 'الكمية يجب أن تكون 1 على الأقل' })
  quantity?: number = 1;
}

export class CreatePackageDto {
  @IsString()
  @IsNotEmpty({ message: 'اسم الباقة مطلوب' })
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @Type(() => Number)
  @IsInt({ message: 'سعر الساعة يجب أن يكون رقماً صحيحاً' })
  @Min(0)
  hourlyPrice: number;

  @Type(() => Number)
  @IsInt({ message: 'سعر اليوم يجب أن يكون رقماً صحيحاً' })
  @Min(0)
  dailyPrice: number;

  @Transform(({ value }) => {
    let parsed = value;
    if (typeof value === 'string') {
      try {
        parsed = JSON.parse(value);
      } catch {
        throw new BadRequestException('صيغة مصفوفة الأدوات (tools) غير صالحة');
      }
    }
    if (!Array.isArray(parsed)) return parsed;
    return plainToInstance(PackageToolItemDto, parsed);
  })
  @IsArray({ message: 'الأدوات يجب أن تكون مصفوفة' })
  @ArrayMinSize(1, { message: 'يجب أن تحتوي الباقة على أداة واحدة على الأقل' })
  @ValidateNested({ each: true })
  @Type(() => PackageToolItemDto)
  tools: PackageToolItemDto[];
}