// dto/payments-summary.dto.ts
import { IsDateString, IsOptional } from 'class-validator';

export class PaymentsSummaryDto {
  @IsOptional() @IsDateString()
  from?: string;

  @IsOptional() @IsDateString()
  to?: string;
}