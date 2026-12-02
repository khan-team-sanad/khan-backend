import { IsString, Matches, MinLength } from 'class-validator';

export class SetDriverDto {
  @IsString({ message: 'اسم السائق يجب أن يكون نصاً' })
  @MinLength(2, { message: 'اسم السائق قصير جداً' })
  driverName: string;

  @IsString({ message: 'رقم هاتف السائق يجب أن يكون نصاً' })
  @Matches(/^[0-9+\-\s]{7,20}$/, { message: 'رقم هاتف السائق غير صالح' })
  driverPhone: string;
}
