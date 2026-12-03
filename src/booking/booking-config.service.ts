import { BadRequestException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { GeoPoint } from './booking.pricing.js';

export const SettingKey = {
  PROTECTION_FEE_PERCENT: 'PROTECTION_FEE_PERCENT',
  TECHNICIAN_COMMISSION_PERCENT: 'TECHNICIAN_COMMISSION_PERCENT',
  PRICE_PER_KM: 'PRICE_PER_KM',
  MINIMUM_DELIVERY_FEE: 'MINIMUM_DELIVERY_FEE',
} as const;

export type SettingKey = (typeof SettingKey)[keyof typeof SettingKey];

const MINUTE = 60_000;

@Injectable()
export class BookingConfigService {
  readonly cartHoldMinutes: number;
  readonly cancelWindowMinutes: number;
  readonly technicianDelayMinutes: number;
  readonly lateGraceMinutes: number;
  readonly openHour: number;
  readonly closeHour: number;
  private readonly hourInStoreTime: Intl.DateTimeFormat;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.cartHoldMinutes = Number(config.get('CART_HOLD_MINUTES', 5));
    this.cancelWindowMinutes = Number(config.get('CANCEL_WINDOW_MINUTES', 30));
    this.technicianDelayMinutes = Number(
      config.get('TECHNICIAN_REQUEST_DELAY_MINUTES', this.cancelWindowMinutes),
    );
    this.lateGraceMinutes = Number(config.get('LATE_GRACE_MINUTES', 15));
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

  // Handover, return, delivery and collection only (C81, C94). Placing a booking is allowed at any time.
  assertBusinessHours(date = new Date()) {
    if (!this.isWithinBusinessHours(date)) {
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

  // Technician requests created before this moment are visible to technicians (C100).
  technicianVisibleBefore(now = new Date()) {
    return new Date(now.getTime() - this.technicianDelayMinutes * MINUTE);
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

// Allowed values per setting (C47, C64, C66).
export function validateSettingValue(key: string, value: number) {
  const isPercent =
    key === SettingKey.PROTECTION_FEE_PERCENT || key === SettingKey.TECHNICIAN_COMMISSION_PERCENT;
  const isMoney = key === SettingKey.PRICE_PER_KM || key === SettingKey.MINIMUM_DELIVERY_FEE;

  if (isPercent && (value < 0 || value > 100)) {
    throw new BadRequestException('قيمة النسبة يجب أن تكون بين 0 و 100');
  }
  if (isMoney && value % 5 !== 0) {
    throw new BadRequestException('المبلغ يجب أن يكون من مضاعفات 5');
  }
}
