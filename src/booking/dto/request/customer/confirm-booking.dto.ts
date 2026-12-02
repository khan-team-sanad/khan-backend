import { IsBoolean, IsOptional } from 'class-validator';

export class ConfirmBookingDto {
  @IsOptional()
  @IsBoolean({ message: 'حقل طلب الفني يجب أن يكون قيمة منطقية' })
  needsTechnician?: boolean = false;
}