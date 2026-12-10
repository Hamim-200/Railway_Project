import { randomUUID } from "node:crypto";

import { Long, ObjectId } from "mongodb";
import SSLCommerzPayment from "sslcommerz-lts";

import { client } from "../../config/db.ts";
import type { Role } from "../../lib/roles.ts";
import bookingRepository from "../booking/booking.repository.ts";
import { bookingsCollection, type Booking } from "../booking/booking.model.ts";
import { trainCollection, type Train } from "../train/train.model.ts";
import trainService from "../train/train.service.ts";
import type { PaymentProvider } from "./payment.model.ts";
import { paymentsCollection } from "./payment.model.ts";

const loadAllPayments = async () => {
  const cursor = paymentsCollection.find();
  const result = await cursor.toArray();
  return result;
};

export type PaymentCompletionResult =
  | { status: "confirmed" }
  | { status: "paid_unconfirmed" }
  | { status: "duplicate" }
  | { status: "invalid" };

export type DemoPaymentResult =
  | { status: "confirmed" }
  | { status: "paid_unconfirmed" }
  | { status: "duplicate" }
  | { status: "not_found" }
  | { status: "forbidden" }
  | { status: "invalid" };

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === 11000;

interface SuccessDetails {
  booking: Booking;
  train: Train;
  amountMinor: number;
  provider: PaymentProvider;
  providerTransactionId: string;
  providerValidationId?: string | null;
}

/**
 * The single place that records a successful payment, increments the
 * server-owned seat counter, and moves the booking to a terminal status.
 * It runs inside one transaction so a partial write can never commit.
 */
const applyPaymentSuccess = async (
  details: SuccessDetails
): Promise<PaymentCompletionResult> => {
  const session = client.startSession();

  try {
    const outcome = await session.withTransaction(async () => {
      const now = new Date();

      await paymentsCollection.insertOne(
        {
          _id: new ObjectId(),
          bookingId: details.booking._id,
          provider: details.provider,
          providerTransactionId: details.providerTransactionId,
          providerValidationId: details.providerValidationId ?? null,
          status: "SUCCEEDED",
          amount: {
            amountMinor: Long.fromNumber(details.amountMinor),
            currency: "BDT",
          },
          receivedAt: now,
          createdAt: now,
          updatedAt: now,
        },
        { session }
      );

      // Atomic capacity guard: the only place confirmedCount increases.
      const capacity = await trainCollection.updateOne(
        {
          _id: details.train._id,
          $expr: {
            $lte: [
              { $add: ["$confirmedCount", details.booking.quantity] },
              "$capacity",
            ],
          },
        },
        { $inc: { confirmedCount: details.booking.quantity } },
        { session }
      );

      const terminal =
        capacity.modifiedCount === 1
          ? {
              status: "CONFIRMED" as const,
              bookingReference: `REF-${randomUUID()}`,
              confirmedAt: now,
              refundNotice: null,
            }
          : {
              status: "PAID_UNCONFIRMED" as const,
              bookingReference: null,
              confirmedAt: null,
              refundNotice: { code: "REFUND_48H" as const, shownAt: now },
            };

      const updated = await bookingsCollection.updateOne(
        { _id: details.booking._id, status: "PENDING_PAYMENT" },
        {
          $set: {
            ...terminal,
            totalPaid: { amountMinor: details.amountMinor, currency: "BDT" as const },
            paymentSucceededAt: now,
            updatedAt: now,
          },
        },
        { session }
      );

      // Already terminal: abort so nothing from this attempt is committed.
      if (updated.modifiedCount !== 1) {
        throw new Error("BOOKING_NOT_PENDING");
      }

      return terminal.status === "CONFIRMED" ? "confirmed" : "paid_unconfirmed";
    });

    return outcome === "confirmed"
      ? { status: "confirmed" }
      : { status: "paid_unconfirmed" };
  } catch (error) {
    if (isDuplicateKey(error)) {
      return { status: "duplicate" };
    }
    console.error("Payment success transaction failed", error);
    return { status: "invalid" };
  } finally {
    await session.endSession();
  }
};

/**
 * Verifies a provider notification, then runs the approved payment-success
 * transaction. Duplicate notifications are no-ops.
 */
const completePayment = async (
  notification: Record<string, unknown>
): Promise<PaymentCompletionResult> => {
  const valId = notification.val_id;
  if (typeof valId !== "string" || valId.length === 0) {
    return { status: "invalid" };
  }

  const storeId = process.env.SSLCOMMERZ_STORE_ID;
  const storePassword = process.env.SSLCOMMERZ_STORE_PASS;
  if (!storeId || !storePassword) {
    return { status: "invalid" };
  }

  const sslcz = new SSLCommerzPayment(
    storeId,
    storePassword,
    process.env.SSLCOMMERZ_STORE_IS_LIVE === "true"
  );

  let validation;
  try {
    validation = await sslcz.validate({ val_id: valId });
  } catch (error) {
    console.error("SSLCommerz payment validation failed", error);
    return { status: "invalid" };
  }

  if (validation?.status !== "VALID" && validation?.status !== "VALIDATED") {
    return { status: "invalid" };
  }

  const tranId =
    typeof validation.tran_id === "string"
      ? validation.tran_id
      : typeof notification.tran_id === "string"
        ? notification.tran_id
        : null;
  if (!tranId) {
    return { status: "invalid" };
  }

  const booking = await bookingRepository.findByProviderTransactionId(tranId);
  if (!booking) {
    return { status: "invalid" };
  }
  if (booking.status === "CONFIRMED") {
    return { status: "duplicate" };
  }
  if (booking.status === "PAID_UNCONFIRMED") {
    return { status: "paid_unconfirmed" };
  }

  const train = await trainService.loadTrainById(booking.trainId.toHexString());
  if (!train) {
    return { status: "invalid" };
  }

  const amountMinor = train.fare.amountMinor * booking.quantity;
  const reportedAmount = Number(validation.amount);
  const reportedCurrency = validation.currency ?? validation.currency_type;
  if (
    !Number.isSafeInteger(amountMinor) ||
    amountMinor <= 0 ||
    !Number.isFinite(reportedAmount) ||
    Math.round(reportedAmount * 100) !== amountMinor ||
    reportedCurrency !== "BDT"
  ) {
    return { status: "invalid" };
  }

  if (await paymentsCollection.findOne({ providerTransactionId: tranId })) {
    return { status: "duplicate" };
  }

  return applyPaymentSuccess({
    booking,
    train,
    amountMinor,
    provider: "SSLCOMMERZ",
    providerTransactionId: tranId,
    providerValidationId: valId,
  });
};

/**
 * Demo-mode payment used when SSLCommerz credentials are unavailable. Owner
 * (or an Admin) confirms the booking through the same capacity guard and
 * transaction as a real provider success, so seat accounting stays correct.
 * It is only enabled when DEMO_PAYMENT=true.
 */
const completeDemoPayment = async (
  bookingId: string,
  actor: { userId: string; role: Role }
): Promise<DemoPaymentResult> => {
  if (process.env.DEMO_PAYMENT !== "true") {
    return { status: "invalid" };
  }

  if (!ObjectId.isValid(bookingId)) {
    return { status: "not_found" };
  }

  const booking = await bookingRepository.findById(new ObjectId(bookingId));
  if (!booking) {
    return { status: "not_found" };
  }

  if (booking.userId !== actor.userId && actor.role !== "ADMIN") {
    return { status: "forbidden" };
  }

  if (booking.status === "CONFIRMED") {
    return { status: "duplicate" };
  }
  if (booking.status === "PAID_UNCONFIRMED") {
    return { status: "paid_unconfirmed" };
  }

  const train = await trainService.loadTrainById(booking.trainId.toHexString());
  if (!train) {
    return { status: "invalid" };
  }

  const amountMinor = train.fare.amountMinor * booking.quantity;
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    return { status: "invalid" };
  }

  if (await paymentsCollection.findOne({ bookingId: booking._id })) {
    return { status: "duplicate" };
  }

  return applyPaymentSuccess({
    booking,
    train,
    amountMinor,
    provider: "DEMO",
    providerTransactionId: booking.providerTransactionId,
  });
};

export default {
  loadAllPayments,
  completePayment,
  completeDemoPayment,
};
