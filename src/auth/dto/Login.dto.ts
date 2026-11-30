import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class LoginDto {

  @IsString()
  @IsNotEmpty()
  @Matches(/^(09|\+9639|009639)\d{8}$/, {
    message: 'رقم الهاتف يجب أن يبدأ بـ 09 أو +9639 أو 009639 ويتبعه 8 أرقام',
  })
  phone: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}