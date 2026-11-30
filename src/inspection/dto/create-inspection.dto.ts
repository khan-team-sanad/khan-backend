import { IsInt, IsOptional, Min, MaxLength, IsUrl, IsDateString } from 'class-validator';

export class CreateInspectionDto {
  @IsInt()
  @Min(1)
  bookingItemId: number;

  @IsUrl()
  @MaxLength(500)
  handoverImageUrl: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  handoverNotes?: string;

  @IsInt()
  @Min(1)
  handoverAdminId: number;

  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  returnImageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  returnNotes?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  returnAdminId?: number;

  @IsOptional()
  @IsDateString()
  returnAt?: string;
}