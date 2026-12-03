import { IsEnum, IsOptional } from 'class-validator';
import { EnumRoles } from '../../../common/enums/enum_Roles.js';

export class FilterUsersDto {
  @IsOptional()
  @IsEnum(EnumRoles, { message: 'الدور غير صالح' })
  role?: EnumRoles;
}
