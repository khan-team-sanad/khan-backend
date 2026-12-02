import { PartialType } from '@nestjs/mapped-types';
import { CreateBookingPackageDto } from './create-booking-package.dto.js';

export class UpdateBookingPackageDto extends PartialType(CreateBookingPackageDto) {}