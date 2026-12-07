import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { TechnicianAssignmentStatus } from '../../common/enums/technician_assignment_status.js';

// GET /technician-requests/open
export class FilterOpenRequestsDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number = 10;
}

// GET /technician-requests/my
export class FilterMyJobsDto extends FilterOpenRequestsDto {
  @IsOptional() @IsEnum(TechnicianAssignmentStatus)
  status?: TechnicianAssignmentStatus;
}

// GET /admin/technician-assignments
export class FilterAssignmentsAdminDto extends FilterMyJobsDto {
  @IsOptional() @Type(() => Number) @IsInt()
  technicianId?: number;
}
