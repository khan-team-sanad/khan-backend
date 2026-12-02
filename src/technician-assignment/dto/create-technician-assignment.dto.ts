import { IsInt, IsOptional, Min, IsEnum, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { TechnicianAssignmentStatus } from '../../common/enums/technician_assignment_status.js';

export class CreateTechnicianAssignmentDto {
  @IsInt()
  @Min(1)
  bookingId: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  technicianId?: number;

  @IsInt()
  @Min(0)
  technicianFee: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  commissionRateAtBooking: number;

  @IsOptional()
  @IsEnum(TechnicianAssignmentStatus)
  status?: TechnicianAssignmentStatus = TechnicianAssignmentStatus.OPEN;
}