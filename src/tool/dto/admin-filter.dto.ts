import { IsBoolean, IsOptional } from "class-validator";
import { FilterToolDto } from "./filter-tool.dto.js";
import { Transform } from "class-transformer";

export class AdminFilterToolDto extends FilterToolDto {
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isActive?: boolean;
}