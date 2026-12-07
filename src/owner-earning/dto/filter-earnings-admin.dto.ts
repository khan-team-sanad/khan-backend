// dto/filter-earnings-admin.dto.ts
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { EarningStatus } from '../../common/enums/earning_status.js';

export class FilterEarningsAdminDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number = 10;

  @IsOptional() @Type(() => Number) @IsInt()
  ownerId?: number;

  @IsOptional() @IsEnum(EarningStatus)
  status?: EarningStatus;
}