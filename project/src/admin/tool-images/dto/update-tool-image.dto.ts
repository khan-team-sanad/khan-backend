import { PartialType } from '@nestjs/mapped-types';
import { CreateToolImageDto } from './create-tool-image.dto.js';

export class UpdateToolImageDto extends PartialType(CreateToolImageDto) {}