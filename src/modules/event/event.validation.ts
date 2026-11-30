import AppError from "../../utils/AppError";
import {
  getBody,
  isNonEmptyString,
  isPositiveInteger,
  isValidDate,
  isValidPrice,
} from "../../utils/validation";
import type { TFieldError } from "../../types";
import type { ICreateEventPayload, IUpdateEventPayload } from "./event.interface";

// The only fields an organizer may change
const UPDATABLE_FIELDS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price",
] as const;

// Checks one field and adds a problem to the list if it is wrong
const checkField = (field: string, value: unknown, errors: TFieldError[]) => {
  if (field === "title" || field === "description" || field === "category" || field === "location") {
    if (!isNonEmptyString(value)) {
      errors.push({ field, message: `${field} is required and must be text` });
    }
  }
  if (field === "date" && !isValidDate(value)) {
    errors.push({ field, message: "date must be a valid date, for example 2026-12-10T10:00:00.000Z" });
  }
  if (field === "total_seats" && !isPositiveInteger(value)) {
    errors.push({ field, message: "total_seats must be a whole number greater than 0" });
  }
  if (field === "price" && !isValidPrice(value)) {
    errors.push({ field, message: "price must be a number 0 or greater" });
  }
};

// POST /api/v1/events: every field is required
export const validateCreateEvent = (rawBody: unknown): ICreateEventPayload => {
  const body = getBody(rawBody);
  const errors: TFieldError[] = [];

  for (const field of UPDATABLE_FIELDS) {
    checkField(field, body[field], errors);
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return {
    title: (body.title as string).trim(),
    description: (body.description as string).trim(),
    category: (body.category as string).trim(),
    date: body.date as string,
    location: (body.location as string).trim(),
    total_seats: body.total_seats as number,
    price: body.price as number | string,
  };
};

// PATCH /api/v1/events/:id: only the fields that were sent, at least one
export const validateUpdateEvent = (rawBody: unknown): IUpdateEventPayload => {
  const body = getBody(rawBody);
  const errors: TFieldError[] = [];
  const payload: Record<string, unknown> = {};

  for (const field of UPDATABLE_FIELDS) {
    if (body[field] !== undefined) {
      checkField(field, body[field], errors);
      const value = body[field];
      payload[field] = typeof value === "string" ? value.trim() : value;
    }
  }

  if (Object.keys(payload).length === 0) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: `Send at least one of: ${UPDATABLE_FIELDS.join(", ")}` },
    ]);
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return payload as IUpdateEventPayload;
};
