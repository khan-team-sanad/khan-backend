import { Injectable } from '@nestjs/common';
import { CreateBookingDeliveryDto } from './dto/create-booking-delivery.dto.js';
import { UpdateBookingDeliveryDto } from './dto/update-booking-delivery.dto.js';

@Injectable()
export class BookingDeliveryService {
  create(createBookingDeliveryDto: CreateBookingDeliveryDto) {
    return 'This action adds a new bookingDelivery';
  }

  findAll() {
    return `This action returns all bookingDelivery`;
  }

  findOne(id: number) {
    return `This action returns a #${id} bookingDelivery`;
  }

  update(id: number, updateBookingDeliveryDto: UpdateBookingDeliveryDto) {
    return `This action updates a #${id} bookingDelivery`;
  }

  remove(id: number) {
    return `This action removes a #${id} bookingDelivery`;
  }
}
