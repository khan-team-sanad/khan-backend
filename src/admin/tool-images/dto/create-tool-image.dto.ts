import { IsInt, Min, IsUrl, IsOptional, IsBoolean, MaxLength } from 'class-validator';

export class CreateToolImageDto {
  @IsInt()
  @Min(1)
  toolId: number;

  @IsUrl()
  @MaxLength(500)
  imageUrl: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean = false;
}