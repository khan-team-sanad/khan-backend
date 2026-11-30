// auth/Dtos/resetPassword.dto.ts
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ResetPasswordDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @Matches(/^(09|\+9639|009639)\d{8}$/, {
    message: 'رقم الهاتف يجب أن يبدأ بـ 09 أو +9639 أو 009639 ويتبعه 8 أرقام',
  })
  phone: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{6}$/, { message: 'رمز التحقق يجب أن يتكون من 6 أرقام' })
  otp: string;

  @IsString()
  @MinLength(8, { message: 'كلمة المرور يجب ألا تقل عن 8 أحرف' })
  newPassword: string;
}