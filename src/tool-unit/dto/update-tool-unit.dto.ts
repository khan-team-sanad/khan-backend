import { PartialType } from '@nestjs/mapped-types';
import { CreateToolUnitDto } from './create-tool-unit.dto.js';

export class UpdateToolUnitDto extends PartialType(CreateToolUnitDto) {}