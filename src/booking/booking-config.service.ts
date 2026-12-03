import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { GeoPoint } from './booking.pricing.js';

export const SettingKey = {
  PROTECTION_FEE_PERCENT: 'PROTECTION_FEE_PERCENT',
  TECHNICIAN_COMMISSION_PERCENT: 'TECHNICIAN_COMMISSION_PERCENT',
  PRICE_PER_KM: 'PRICE_PER_KM',
  MINIMUM_DELIVERY_FEE: 'MINIMUM_DELIVERY_FEE',
  GRACE_PERIOD_MINUTES: 'GRACE_PERIOD_MINUTES',
  MINOR_DAMAGE_PERCENT: 'MINOR_DAMAGE_PERCENT',
} as const;

export type SettingKey = (typeof SettingKey)[keyof typeof SettingKey];

const MINUTE = 60_000;

@Injectable()
export class BookingConfigService {
  readonly cartHoldMinutes: number;
  readonly cancelWindowMinutes: number;
  readonly openHour: number;
  readonly closeHour: number;
  private readonly hourInStoreTime: Intl.DateTimeFormat;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.cartHoldMinutes = Number(config.get('CART_HOLD_MINUTES', 10));
    this.cancelWindowMinutes = Number(config.get('CANCEL_WINDOW_MINUTES', 30));
    this.openHour = Number(config.get('BUSINESS_OPEN_HOUR', 7));
    this.closeHour = Number(config.get('BUSINESS_CLOSE_HOUR', 22));
    this.hourInStoreTime = new Intl.DateTimeFormat('en-GB', {
      timeZone: config.get('BUSINESS_TIMEZONE', 'Asia/Damascus'),
      hour: 'numeric',
      hourCycle: 'h23',
    });
  }

  // Store hours in the store's own time zone: open at openHour, closed from closeHour.
  isWithinBusinessHours(date = new Date()) {
    const hour = Number(this.hourInStoreTime.format(date));
    return hour >= this.openHour && hour < this.closeHour;
  }

  assertBusinessHours() {
    if (!this.isWithinBusinessHours()) {
      throw new BadRequestException(
        `هذه العملية متاحة فقط خلال ساعات العمل (من ${this.openHour}:00 حتى ${this.closeHour}:00)`,
      );
    }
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