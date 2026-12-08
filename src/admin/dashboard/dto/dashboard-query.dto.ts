import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Min } from 'class-validator';

export class DashboardQueryDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  // Same window as GET /admin/bookings?endingWithinMinutes. The list has no stored default; 60 is its documented reminder call.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  endingWithinMinutes?: number;
}
