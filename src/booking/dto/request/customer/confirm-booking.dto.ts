import { IsBoolean, IsEnum, IsInt, IsOptional, Min } from 'class-validator';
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

  // "Add a technician" (C87): the fee is the sum of Tool.technicianFee of the distinct tools.
  @IsOptional()
  @IsBoolean({ message: 'حقل طلب الفني يجب أن يكون قيمة منطقية' })
  withTechnician?: boolean = false;
}
