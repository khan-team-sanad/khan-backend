import { IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class SwapUnitDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  toolUnitId: number;
}
