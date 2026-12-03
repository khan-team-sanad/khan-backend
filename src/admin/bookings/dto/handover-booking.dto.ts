import { ArrayMinSize, IsArray, IsInt, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import { plainToInstance, Transform, Type } from 'class-transformer';

export class HandoverItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookingItemId: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

// multipart/form-data: `images` = one photo per line, `items` = JSON array in the same order.
// e.g. items = '[{"bookingItemId":12},{"bookingItemId":13,"notes":"خدش بسيط"}]'
export class HandoverBookingDto {
  @Transform(({ value }) => {
    let parsed = value;
    if (typeof value === 'string') {
      try {
        parsed = JSON.parse(value);
      } catch {
        return value;
      }
    }
    return Array.isArray(parsed) ? plainToInstance(HandoverItemDto, parsed) : parsed;
  })
  @IsArray({ message: 'يجب إرسال items كمصفوفة JSON صحيحة' })
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  items: HandoverItemDto[];
}
