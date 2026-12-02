import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import { DeliveryMethod, ReturnMethod } from '../../generated/prisma/client.js';

export class ConfirmBookingDto {
  @IsEnum(DeliveryMethod, { message: 'طريقة الاستلام غير صالحة' })
  deliveryMethod: DeliveryMethod;

  @IsEnum(ReturnMethod, { message: 'طريقة الإرجاع غير صالحة' })
  returnMethod: ReturnMethod;

  @ValidateIf(
    (o) =>
      o.deliveryMethod === DeliveryMethod.DELIVERY ||
      o.returnMethod === ReturnMethod.COLLECTION,
  )
  @IsString({ message: 'عنوان التوصيل مطلوب' })
  addressText?: string;

  @ValidateIf(
    (o) =>
      o.deliveryMethod === DeliveryMethod.DELIVERY ||
      o.returnMethod === ReturnMethod.COLLECTION,
  )
  @Type(() => Number)
  @IsNumber({}, { message: 'خط العرض (latitude) مطلوب' })
  latitude?: number;

  @ValidateIf(
    (o) =>
      o.deliveryMethod === DeliveryMethod.DELIVERY ||
      o.returnMethod === ReturnMethod.COLLECTION,
  )
  @Type(() => Number)
  @IsNumber({}, { message: 'خط الطول (longitude) مطلوب' })
  longitude?: number;

  @IsOptional()
  @IsBoolean({ message: 'حقل طلب الفني يجب أن يكون قيمة منطقية' })
  needsTechnician?: boolean = false;
}