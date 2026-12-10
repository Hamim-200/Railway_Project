import type { Booking } from "./booking.model.ts";

/** Exact approved message from BUSINESS_RULES.md BINV-010 / UC-008. */
const REFUND_NOTICE_MESSAGE =
  "Ticket is not available anymore. Your money will be refunded in 48 hours.";

/** Maps a persisted booking to the public API shape. */
export function toPublicBooking(booking: Booking) {
  return {
    id: booking._id.toHexString(),
    userId: booking.userId,
    trainId: booking.trainId.toHexString(),
    status: booking.status,
    quantity: booking.quantity,
    tickets: booking.tickets,
    bookingReference: booking.bookingReference,
    totalPaid: booking.totalPaid,
    // Generated from the approved constant, never stored as database text.
    refundNotice:
      booking.status === "PAID_UNCONFIRMED"
        ? { code: "REFUND_48H" as const, message: REFUND_NOTICE_MESSAGE }
        : null,
    confirmedAt: booking.confirmedAt?.toISOString() ?? null,
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
  };
}
