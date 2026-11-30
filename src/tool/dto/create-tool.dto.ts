import { IsString, IsOptional, IsNumber, IsInt, Min, Max, IsBoolean, IsUrl } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateToolDto {
  @IsString()
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsInt()
  @Min(1)
  categoryId: number;

  @IsInt()
  @Min(0)
  hourlyPrice: number;

  @IsInt()
  @Min(0)
  dailyPrice: number;

  @IsInt()
  @Min(0)
  depositAmount: number;

  @IsInt()
  @Min(0)
  protectionFee: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  technicianFee?: number = 0;

  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  safetyVideoUrl?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;
}