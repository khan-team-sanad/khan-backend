import {
  IsEnum,
  IsNumber,
  IsString,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import { DeliveryMethod } from '../../../../common/enums/delivery_method.js';
import { ReturnMethod } from '../../../../common/enums/return_method.js';

export class SetDeliveryDto {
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
  @IsNumber({}, { message: 'خط العرض (latitude) يجب أن يكون رقماً' })
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ValidateIf(
    (o) =>
      o.deliveryMethod === DeliveryMethod.DELIVERY ||
      o.returnMethod === ReturnMethod.COLLECTION,
  )
  @Type(() => Number)
  @IsNumber({}, { message: 'خط الطول (longitude) يجب أن يكون رقماً' })
  @Min(-180)
  @Max(180)
  longitude?: number;
}