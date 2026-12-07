import { IsIn } from 'class-validator';
import { CancelReason } from '../../../../common/enums/cancel_reason.js';

// NO_SHOW has its own endpoint. CUSTOMER_REQUEST here is a customer who calls after his own
// 30-minute window has passed (C100).
const ADMIN_CANCEL_REASONS = [
  CancelReason.CUSTOMER_REQUEST,
  CancelReason.TOOL_UNAVAILABLE,
  CancelReason.DELIVERY_NOT_POSSIBLE,
] as const;

export class AdminCancelBookingDto {
  @IsIn(ADMIN_CANCEL_REASONS, {
    message: 'سبب الإلغاء يجب أن يكون CUSTOMER_REQUEST أو TOOL_UNAVAILABLE أو DELIVERY_NOT_POSSIBLE',
  })
  cancelReason: CancelReason;
}
