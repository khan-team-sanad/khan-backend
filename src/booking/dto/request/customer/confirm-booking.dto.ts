import { IsArray, IsBoolean, IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { RentalType } from '../../../../common/enums/rental_type.js';

export class ConfirmBookingDto {
  @IsEnum(RentalType, { message: 'نوع الإيجار يجب أن يكون HOURLY أو DAILY' })
  rentalType: RentalType;

  @Type(() => Number)
  @IsInt({ message: 'مدة الإيجار يجب أن تكون رقماً صحيحاً' })
  @Min(1, { message: 'مدة الإيجار يجب أن تكون 1 على الأقل' })
  duration: number;

  @IsOptional()
  @IsBoolean({ message: 'حقل الحماية يجب أن يكون قيمة منطقية' })
  withProtection?: boolean = false;

  @IsOptional()
  @IsBoolean({ message: 'حقل طلب الفني يجب أن يكون قيمة منطقية' })
  withTechnician?: boolean = false;

  // The tools this booking should include a technician for. Empty means no technician.
  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  technicianToolIds?: number[];
}
