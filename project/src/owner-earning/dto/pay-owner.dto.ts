// dto/pay-owner.dto.ts
import { ArrayMinSize, IsArray, IsInt, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class PayOwnerDto {
  @Type(() => Number) @IsInt()
  ownerId: number;

  // Omit it to pay every pending earning of this owner
  @IsOptional() @IsArray() @ArrayMinSize(1) @IsInt({ each: true })
  earningIds?: number[];
}