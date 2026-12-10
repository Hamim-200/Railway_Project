import type { Request, Response } from "express";

import { ObjectId } from "mongodb";
import SSLCommerzPayment from "sslcommerz-lts";

import { sendError } from "../../lib/http-error.ts";
import { isRole } from "../../lib/roles.ts";
import bookingRepository from "../booking/booking.repository.ts";
import trainService from "../train/train.service.ts";
import paymentService from "./payment.service.ts";

const clientBaseUrl = () =>
  process.env.CLIENT_HOST_URL ?? "http://localhost:3000";

const serverBaseUrl = () =>
  process.env.SERVER_HOST_URL ?? "http://localhost:5000";

const sessionActor = (res: Response) => {
  const session = res.locals.session as
    | { user?: { id?: unknown; role?: unknown } }
    | undefined;
  const userId =
    typeof session?.user?.id === "string" ? session.user.id : null;
  const role = isRole(session?.user?.role) ? session.user.role : null;
  return { userId, role };
};

const getSSLCz = () => {
  const storeId = process.env.SSLCOMMERZ_STORE_ID;
  const storePassword = process.env.SSLCOMMERZ_STORE_PASS;
  if (!storeId || !storePassword) {
    return null;
  }

  return new SSLCommerzPayment(
    storeId,
    storePassword,
    process.env.SSLCOMMERZ_STORE_IS_LIVE === "true"
  );
};

const getAllPayments = async (_req: Request, res: Response) => {
  const payments = await paymentService.loadAllPayments();
  res.send({
    data: payments,
  });
};

/**
 * Starts a payment for the caller's own booking. In demo mode it returns the
 * local demo gateway URL instead of leaving the app.
 */
const initPayment = async (req: Request, res: Response) => {
  const bookingId = req.body?.bookingId;
  if (typeof bookingId !== "string" || !ObjectId.isValid(bookingId)) {
    sendError(res, 400, "VALIDATION_ERROR", "A valid bookingId is required.");
    return;
  }

  const { userId } = sessionActor(res);
  if (!userId) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

  const booking = await bookingRepository.findById(new ObjectId(bookingId));
  if (!booking) {
    sendError(res, 404, "NOT_FOUND", "Booking not found.");
    return;
  }

  // A passenger may only pay for their own booking.
  if (booking.userId !== userId) {
    sendError(res, 403, "FORBIDDEN", "This booking does not belong to you.");
    return;
  }

  if (booking.status !== "PENDING_PAYMENT") {
    sendError(
      res,
      409,
      "BOOKING_NOT_PENDING",
      "This booking is no longer awaiting payment."
    );
    return;
  }

  if (process.env.DEMO_PAYMENT === "true") {
    res.send({
      success: true,
      mode: "DEMO",
      url: `/payment/demo/${bookingId}`,
    });
    return;
  }

  const train = await trainService.loadTrainById(booking.trainId.toHexString());
  if (!train) {
    sendError(res, 404, "NOT_FOUND", "Train not found.");
    return;
  }

  const sslcz = getSSLCz();
  if (!sslcz) {
    sendError(
      res,
      503,
      "PAYMENT_NOT_CONFIGURED",
      "Payment is not configured. Set SSLCommerz credentials or enable DEMO_PAYMENT=true."
    );
    return;
  }

  const totalAmount = (train.fare.amountMinor * booking.quantity) / 100;

  const data = {
    total_amount: totalAmount,
    currency: "BDT",
    tran_id: booking.providerTransactionId, // correlates the callback to this booking
    success_url: `${serverBaseUrl()}/api/v1/payments/success`,
    fail_url: `${serverBaseUrl()}/api/v1/payments/failure`,
    cancel_url: `${serverBaseUrl()}/api/v1/payments/failure`,
    ipn_url: `${serverBaseUrl()}/api/v1/payments/ipn`,
    shipping_method: "No",
    product_name: `${train.name} (${train.number})`,
    product_category: "Travel",
    product_profile: "general",
    cus_name: "Railway Express Passenger",
    cus_email: "passenger@example.com",
    cus_add1: "Dhaka",
    cus_add2: "Dhaka",
    cus_city: "Dhaka",
    cus_state: "Dhaka",
    cus_postcode: "1000",
    cus_country: "Bangladesh",
    cus_phone: "01711111111",
    cus_fax: "01711111111",
    ship_name: "Railway Express Passenger",
    ship_add1: "Dhaka",
    ship_add2: "Dhaka",
    ship_city: "Dhaka",
    ship_state: "Dhaka",
    ship_postcode: 1000,
    ship_country: "Bangladesh",
  };

  try {
    const apiResponse = await sslcz.init(data);
    const gatewayUrl = apiResponse?.GatewayPageURL;
    if (typeof gatewayUrl !== "string" || gatewayUrl.length === 0) {
      sendError(
        res,
        502,
        "PAYMENT_GATEWAY_ERROR",
        "The payment gateway did not return a checkout URL."
      );
      return;
    }

    res.send({ success: true, mode: "SSLCOMMERZ", url: gatewayUrl });
  } catch (error) {
    console.error("SSLCommerz init failed", error);
    sendError(
      res,
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Could not start payment. Try again."
    );
  }
};

/**
 * Completes a booking in demo mode. Only enabled with DEMO_PAYMENT=true and
 * only for the caller's own booking.
 */
const completeDemoPayment = async (req: Request, res: Response) => {
  const bookingId = req.body?.bookingId;
  if (typeof bookingId !== "string" || !ObjectId.isValid(bookingId)) {
    sendError(res, 400, "VALIDATION_ERROR", "A valid bookingId is required.");
    return;
  }

  const { userId, role } = sessionActor(res);
  if (!userId || !role) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

  const result = await paymentService.completeDemoPayment(bookingId, {
    userId,
    role,
  });

  switch (result.status) {
    case "confirmed":
    case "duplicate":
      res.send({ success: true, status: "CONFIRMED" });
      return;
    case "paid_unconfirmed":
      res.send({ success: true, status: "PAID_UNCONFIRMED" });
      return;
    case "not_found":
      sendError(res, 404, "NOT_FOUND", "Booking not found.");
      return;
    case "forbidden":
      sendError(res, 403, "FORBIDDEN", "This booking does not belong to you.");
      return;
    case "invalid":
      sendError(
        res,
        409,
        "PAYMENT_NOT_COMPLETED",
        "Demo payment is disabled or could not be completed."
      );
      return;
  }
};

const completePayment = async (req: Request, res: Response) => {
  const body =
    typeof req.body === "object" && req.body !== null && !Array.isArray(req.body)
      ? (req.body as Record<string, unknown>)
      : {};

  const result = await paymentService.completePayment(body);

  // Only a confirmed booking (or an already-confirmed duplicate) is a success.
  const target =
    result.status === "confirmed" || result.status === "duplicate"
      ? "/payment/success"
      : "/payment/failure";

  res.redirect(303, `${clientBaseUrl()}${target}`);
};

const failPayment = (_req: Request, res: Response) => {
  res.redirect(303, `${clientBaseUrl()}/payment/failure`);
};

export default {
  getAllPayments,
  initPayment,
  completeDemoPayment,
  completePayment,
  failPayment,
};
