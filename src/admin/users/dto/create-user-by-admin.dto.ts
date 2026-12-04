import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { EnumRoles } from '../../../common/enums/enum_Roles.js';


export class CreateUserByAdminDto {
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsString()
  @IsNotEmpty()
  lastName: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^(09|\+9639|009639)\d{8}$/, {
    message: 'رقم الهاتف يجب أن يبدأ بـ 09 أو +9639 أو 009639 ويتبعه 8 أرقام',
  })
  phone: string;

  @IsString()
  @MinLength(8, { message: 'كلمة السر 8 أحرف على الأقل' })
  @Matches(/^(?=.*[A-Za-z\u0600-\u06FF])(?=.*\d).+$/, {
    message: 'كلمة السر يجب أن تحتوي حرفاً ورقماً على الأقل',
  })
  password: string;

  @IsEnum(EnumRoles)
  @IsIn([EnumRoles.OWNER, EnumRoles.TECHNICIAN, EnumRoles.ADMIN], {
    message: 'الدور المسموح به: صاحب أداة أو فني أو مدير',
  })
  role: EnumRoles.OWNER | EnumRoles.TECHNICIAN | EnumRoles.ADMIN;
}