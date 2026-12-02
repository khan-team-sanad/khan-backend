import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class UpdateSettingDto {
  @Type(() => Number)
  @IsInt({ message: 'قيمة الإعداد يجب أن تكون رقماً صحيحاً' })
  @Min(0, { message: 'قيمة الإعداد لا يمكن أن تكون سالبة' })
  value: number;
}