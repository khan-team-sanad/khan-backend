import { IsEnum } from 'class-validator';
import { ToolUnitStatus } from '../../../common/enums/toolUnit_status.js';

export class UpdateToolUnitStatusDto {
  @IsEnum([
    ToolUnitStatus.AVAILABLE,
    ToolUnitStatus.MAINTENANCE,
    ToolUnitStatus.LOST,
  ], {
    message: 'الحالة يجب أن تكون AVAILABLE أو MAINTENANCE أو LOST',
  })
  status: ToolUnitStatus;
}