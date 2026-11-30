import { IsString, IsInt, Min, MaxLength } from 'class-validator';

export class CreateSettingDto {
  @IsString()
  @MaxLength(100)
  key: string;

  @IsInt()
  @Min(0)
  value: number;

  @IsInt()
  @Min(1)
  updatedByAdminId: number;
}