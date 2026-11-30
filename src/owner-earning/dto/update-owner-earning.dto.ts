import { PartialType } from '@nestjs/mapped-types';
import { CreateOwnerEarningDto } from './create-owner-earning.dto.js';

export class UpdateOwnerEarningDto extends PartialType(CreateOwnerEarningDto) {}