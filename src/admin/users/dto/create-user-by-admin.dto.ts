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
  @MinLength(8)
  password: string;

  @IsEnum(EnumRoles)
  @IsIn([EnumRoles.OWNER , EnumRoles.TECHNICIAN , EnumRoles.ADMIN] ,  {
    message: 'الدور المسموح به هو فني أو صاحب أداة فقط',
  })
  role : EnumRoles.OWNER | EnumRoles.TECHNICIAN | EnumRoles.ADMIN

}