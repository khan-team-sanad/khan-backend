import { IsString, IsOptional, IsInt, Min, IsUrl, MaxLength, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class PackageToolItemDto {
  @IsInt()
  @Min(1)
  toolId: number;

  @IsInt()
  @Min(1)
  quantity: number = 1;
}

export class CreatePackageDto {
  @IsString()
  @MaxLength(100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  imageUrl?: string;

  @IsInt()
  @Min(0)
  hourlyPrice: number;

  @IsInt()
  @Min(0)
  dailyPrice: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PackageToolItemDto)
  tools?: PackageToolItemDto[];
}