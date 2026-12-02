import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { GeoPoint } from './booking.pricing.js';

export const SettingKey = {
  PROTECTION_FEE_PERCENT: 'PROTECTION_FEE_PERCENT',
  TECHNICIAN_COMMISSION_RATE: 'TECHNICIAN_COMMISSION_RATE',
  PRICE_PER_KM: 'PRICE_PER_KM',
  MINIMUM_DELIVERY_FEE: 'MINIMUM_DELIVERY_FEE',
} as const;

export type SettingKey = (typeof SettingKey)[keyof typeof SettingKey];

const MINUTE = 60_000;

@Injectable()
export class BookingConfigService {
  readonly cartHoldMinutes: number;
  readonly cancelWindowMinutes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.cartHoldMinutes = Number(config.get('CART_HOLD_MINUTES', 5));
    this.cancelWindowMinutes = Number(config.get('CANCEL_WINDOW_MINUTES', 30));
  }

  get storeLocation(): GeoPoint {
    return {
      lat: Number(this.config.getOrThrow<string>('STORE_LAT')),
      lng: Number(this.config.getOrThrow<string>('STORE_LNG')),
    };
  }

  cartExpiry() {
    return new Date(Date.now() + this.cartHoldMinutes * MINUTE);
  }

  cancelDeadline(confirmedAt: Date) {
    return new Date(confirmedAt.getTime() + this.cancelWindowMinutes * MINUTE);
  }

  // Technician requests become visible once the customer's cancel window has passed.
  technicianVisibleBefore() {
    return new Date(Date.now() - this.cancelWindowMinutes * MINUTE);
  }

  async setting(key: SettingKey) {
    const setting = await this.prisma.setting.findUnique({
      where: { key },
      select: { value: true },
    });

    if (!setting) {
      throw new InternalServerErrorException(`الإعداد ${key} غير موجود`);
    }

    return setting.value;
  }
}
