import { IsIn } from 'class-validator';
import { CancelReason } from '../../../../generated/prisma/client.js';

// NO_SHOW has its own endpoint, and CUSTOMER_REQUEST is for the customer only
const ADMIN_CANCEL_REASONS = [CancelReason.DELIVERY_NOT_POSSIBLE] as const;

export class AdminCancelBookingDto {
  @IsIn(ADMIN_CANCEL_REASONS)
  cancelReason: CancelReason;
}