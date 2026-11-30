import { IsString, IsOptional, IsInt, Min, IsEnum, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { ToolUnitStatus } from '../../common/enums/toolUnit_status.js';

export class CreateToolUnitDto {
  @IsInt()
  @Min(1)
  toolId: number;

  @IsString()
  @MaxLength(50)
  code: string;

  @IsOptional()
  @IsEnum(ToolUnitStatus)
  status?: ToolUnitStatus = ToolUnitStatus.AVAILABLE;

  @IsOptional()
  @IsInt()
  @Min(1)
  ownerId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  ownerCommissionRate?: number;
}