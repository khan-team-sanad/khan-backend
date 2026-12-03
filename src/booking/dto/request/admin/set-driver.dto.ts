import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class SetDriverDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  driverName: string;

  @IsString()
  @Matches(/^\+?[0-9]{7,15}$/, { message: 'رقم هاتف السائق غير صالح' })
  driverPhone: string;
}