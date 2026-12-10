import type { Request, Response } from "express";

import { sendError } from "../../lib/http-error.ts";
import { isRole } from "../../lib/roles.ts";
import bookingService, { isValidIdempotencyKey } from "./booking.service.ts";
import { toPublicBooking } from "./booking.presenter.ts";

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;

const ALLOWED_FIELDS = new Set(["trainId", "quantity", "passengerNames"]);

type ValidationResult =
  | {
      ok: true;
      value: {
        trainId: string;
        quantity: number;
        passengerNames: string[];
      };
    }
  | { ok: false; code: "INVALID_REQUEST" | "VALIDATION_ERROR"; message: string };

function validateBody(body: Record<string, unknown>): ValidationResult {
  const unknownField = Object.keys(body).find(
    (field) => !ALLOWED_FIELDS.has(field)
  );
  if (unknownField) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: `Unknown field: ${unknownField}.`,
    };
  }

  const { trainId, quantity, passengerNames } = body;

  if (typeof trainId !== "string" || !OBJECT_ID_PATTERN.test(trainId)) {
    return {
      ok: false,
      code: "INVALID_REQUEST",
      message: "trainId must be a valid 24-character hexadecimal id.",
    };
  }

  if (
    typeof quantity !== "number" ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 100
  ) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Quantity must be an integer between 1 and 100.",
    };
  }

  if (!Array.isArray(passengerNames)) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "passengerNames must be an array of passenger names.",
    };
  }

  if (passengerNames.length !== quantity) {
    return {
      ok: false,
      code: "VALIDATION_ERROR",
      message: "Passenger name count must equal ticket quantity.",
    };
  }

  const names: string[] = [];
  for (const name of passengerNames) {
    if (typeof name !== "string" || name.trim().length === 0) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Each passenger name must be a non-empty string.",
      };
    }
    names.push(name.trim());
  }

  return {
    ok: true,
    value: { trainId, quantity, passengerNames: names },
  };
}

const createBooking = async (req: Request, res: Response) => {
  const idempotencyKey = req.get("Idempotency-Key");
  if (!isValidIdempotencyKey(idempotencyKey)) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Idempotency-Key header must be a UUIDv4."
    );
    return;
  }

  const body = req.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    sendError(res, 400, "VALIDATION_ERROR", "Request body must be a JSON object.");
    return;
  }

  const validated = validateBody(body as Record<string, unknown>);
  if (!validated.ok) {
    sendError(res, 400, validated.code, validated.message);
    return;
  }

  // Ownership always comes from the verified session, never the request body.
  const session = res.locals.session as
    | { user?: { id?: unknown } }
    | undefined;
  const userId =
    typeof session?.user?.id === "string" ? session.user.id : null;

  if (!userId) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

  const result = await bookingService.createBooking({
    userId,
    trainId: validated.value.trainId,
    quantity: validated.value.quantity,
    tickets: validated.value.passengerNames.map((passengerName) => ({
      passengerName,
    })),
    idempotencyKey,
  });

  switch (result.status) {
    case "created":
      res.status(201).json({ booking: toPublicBooking(result.booking) });
      return;

    case "replayed":
      res.setHeader("Idempotency-Replayed", "true");
      res.status(201).json({ booking: toPublicBooking(result.booking) });
      return;

    case "train_not_found":
      sendError(res, 404, "NOT_FOUND", "Train not found.");
      return;

    case "quantity_exceeds_availability":
      sendError(
        res,
        409,
        "QUANTITY_EXCEEDS_AVAILABILITY",
        `Only ${result.remainingSeats} seat(s) remain. Availability is advisory until payment succeeds.`
      );
      return;

    case "idempotency_key_reuse":
      sendError(
        res,
        409,
        "IDEMPOTENCY_KEY_REUSE",
        "Idempotency key was already used with a different payload."
      );
      return;
  }
};

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

const parsePositiveInteger = (
  value: unknown,
  fallback: number,
  max?: number
): number | null => {
  if (value === undefined) {
    return fallback;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number.parseInt(value, 10);
  if (parsed < 1 || (max !== undefined && parsed > max)) {
    return null;
  }

  return parsed;
};

const listBookings = async (req: Request, res: Response) => {
  const session = res.locals.session as
    | { user?: { id?: unknown; role?: unknown } }
    | undefined;
  const userId =
    typeof session?.user?.id === "string" ? session.user.id : null;
  const role = session?.user?.role;

  if (!userId || !isRole(role)) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

  const page = parsePositiveInteger(req.query.page, 1);
  const pageSize = parsePositiveInteger(
    req.query.pageSize,
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE
  );

  if (page === null || pageSize === null) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      `page must be a positive integer and pageSize must be between 1 and ${MAX_PAGE_SIZE}.`
    );
    return;
  }

  const trainIdValue = req.params.trainId ?? req.query.trainId;
  let trainId: string | undefined;
  if (trainIdValue !== undefined) {
    if (
      typeof trainIdValue !== "string" ||
      !OBJECT_ID_PATTERN.test(trainIdValue)
    ) {
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "trainId must be a valid 24-character hexadecimal id."
      );
      return;
    }
    trainId = trainIdValue;
  }

  const result = await bookingService.listBookings({
    userId,
    role,
    page,
    pageSize,
    ...(trainId ? { trainId } : {}),
  });
  const totalPages = Math.ceil(result.totalItems / pageSize);

  res.json({
    data: result.bookings.map(toPublicBooking),
    pagination: {
      page,
      pageSize,
      totalItems: result.totalItems,
      totalPages,
      hasNext: page < totalPages,
    },
  });
};

const getBooking = async (req: Request, res: Response) => {
  const bookingId = req.params.bookingId;
  if (typeof bookingId !== "string" || !OBJECT_ID_PATTERN.test(bookingId)) {
    sendError(res, 404, "NOT_FOUND", "Booking not found.");
    return;
  }

  const session = res.locals.session as
    | { user?: { id?: unknown; role?: unknown } }
    | undefined;
  const userId =
    typeof session?.user?.id === "string" ? session.user.id : null;
  const role = session?.user?.role;

  if (!userId || !isRole(role)) {
    sendError(res, 401, "UNAUTHENTICATED", "Authentication required.");
    return;
  }

  const result = await bookingService.getBooking(bookingId, { userId, role });
  if (result.status === "not_found") {
    sendError(res, 404, "NOT_FOUND", "Booking not found.");
    return;
  }

  res.json({ booking: toPublicBooking(result.booking) });
};

export default {
  createBooking,
  listBookings,
  getBooking,
};
