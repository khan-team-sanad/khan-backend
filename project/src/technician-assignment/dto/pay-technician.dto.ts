import { ArrayMinSize, IsArray, IsInt, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class PayTechnicianDto {
  @Type(() => Number) @IsInt()
  technicianId: number;

  // Omit it to pay every completed, unpaid job of this technician
  @IsOptional() @IsArray() @ArrayMinSize(1) @IsInt({ each: true })
  assignmentIds?: number[];
}
