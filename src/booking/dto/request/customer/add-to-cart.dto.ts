import { IsEnum, IsInt, IsOptional, Min, ValidateIf } from 'class-validator';
import { Type } from 'class-transformer';
import { RentalType } from '../../../../generated/prisma/client.js';

export class AddToCartDto {
  @ValidateIf((o) => !o.packageId)
  @Type(() => Number)
  @IsInt({ message: 'معرّف الأداة يجب أن يكون رقماً صحيحاً' })
  @Min(1)
  toolId?: number;

  @ValidateIf((o) => !o.toolId)
  @Type(() => Number)
  @IsInt({ message: 'معرّف الباقة يجب أن يكون رقماً صحيحاً' })
  @Min(1)
  packageId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'الكمية يجب أن تكون رقماً صحيحاً' })
  @Min(1, { message: 'الكمية يجب أن تكون 1 على الأقل' })
  quantity?: number = 1;

  @IsEnum(RentalType, { message: 'نوع الإيجار يجب أن يكون HOURLY أو DAILY' })
  rentalType: RentalType;

  @Type(() => Number)
  @IsInt({ message: 'مدة الإيجار يجب أن تكون رقماً صحيحاً' })
  @Min(1, { message: 'مدة الإيجار يجب أن تكون 1 على الأقل' })
  duration: number;
}