import { IsInt, Min } from 'class-validator';

export class CreateBookingPackageDto {
  @IsInt()
  @Min(1)
  bookingId: number;

  @IsInt()
  @Min(1)
  packageId: number;

  @IsInt()
  @Min(0)
  packagePriceAtBooking: number;
}