import { Router } from "express";

import { requireRole } from "../../middleware/require-role.ts";
import paymentController from "./payment.controller.ts";

export const paymentRouter = Router();

// Reading every payment is an Admin-only audit view.
paymentRouter.get("/", requireRole("ADMIN"), paymentController.getAllPayments);

// PERM-004: a Passenger starts and completes payment for their own booking.
// Ownership is checked against the booking in the controller/service.
paymentRouter.post(
  "/init",
  requireRole("PASSENGER"),
  paymentController.initPayment
);

// Local demo gateway; disabled unless DEMO_PAYMENT=true.
paymentRouter.post(
  "/demo",
  requireRole("PASSENGER"),
  paymentController.completeDemoPayment
);

// Provider notifications. The success handler verifies the payment and runs
// the approved payment-success transaction before redirecting to the client.
// These are called by the provider, not the browser, so they carry no session.
paymentRouter.post("/success", paymentController.completePayment);
paymentRouter.post("/failure", paymentController.failPayment);
paymentRouter.post("/ipn", paymentController.completePayment);
