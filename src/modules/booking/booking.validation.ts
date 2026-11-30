import AppError from "../../utils/AppError";
import { getBody, isPositiveInteger } from "../../utils/validation";
import type { TFieldError } from "../../types";
import type { ICreateBookingPayload } from "./booking.interface";

// POST /api/v1/bookings: both fields must be whole numbers of 1 or more
export const validateCreateBooking = (rawBody: unknown): ICreateBookingPayload => {
  const body = getBody(rawBody);
  const errors: TFieldError[] = [];

  if (!isPositiveInteger(body.event_id)) {
    errors.push({ field: "event_id", message: "event_id must be a whole number of 1 or more" });
  }
  if (!isPositiveInteger(body.tickets_booked)) {
    errors.push({ field: "tickets_booked", message: "Must be at least 1" });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return {
    event_id: body.event_id as number,
    tickets_booked: body.tickets_booked as number,
  };
};
