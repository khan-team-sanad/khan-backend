import { Injectable } from '@nestjs/common';
import { CreateBookingPackageDto } from './dto/create-booking-package.dto.js';
import { UpdateBookingPackageDto } from './dto/update-booking-package.dto.js';

@Injectable()
export class BookingPackageService {
  create(createBookingPackageDto: CreateBookingPackageDto) {
    return 'This action adds a new bookingPackage';
  }

  findAll() {
    return `This action returns all bookingPackage`;
  }

  findOne(id: number) {
    return `This action returns a #${id} bookingPackage`;
  }

  update(id: number, updateBookingPackageDto: UpdateBookingPackageDto) {
    return `This action updates a #${id} bookingPackage`;
  }

  remove(id: number) {
    return `This action removes a #${id} bookingPackage`;
  }
}
