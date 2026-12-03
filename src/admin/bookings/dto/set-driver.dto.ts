import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class SetDriverDto {
  @IsString()
  @IsNotEmpty({ message: 'اسم السائق مطلوب' })
  driverName: string;

  @Matches(/^(09|\+9639|009639)\d{8}$/, {
    message: 'رقم الهاتف يجب أن يبدأ بـ 09 أو +9639 أو 009639 ويتبعه 8 أرقام',
  })
  driverPhone: string;
}
