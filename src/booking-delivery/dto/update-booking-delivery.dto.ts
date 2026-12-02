import { PartialType } from '@nestjs/mapped-types';
import { CreateBookingDeliveryDto } from './create-booking-delivery.dto.js';

export class UpdateBookingDeliveryDto extends PartialType(CreateBookingDeliveryDto) {}