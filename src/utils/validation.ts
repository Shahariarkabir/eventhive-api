import AppError from "./AppError";

// Small helpers used by every module's validation file.

// req.body can be missing or not an object, so we always turn it into a plain object first.
export const getBody = (body: unknown): Record<string, unknown> => {
  if (typeof body === "object" && body !== null && !Array.isArray(body)) {
    return body as Record<string, unknown>;
  }
  return {};
};

// True when the value is text with at least one non-space character
export const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === "string" && value.trim() !== "";
};

// A simple email check: something@something.something
export const isValidEmail = (value: unknown): value is string => {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
};

// A whole number of 1 or more, for example 1, 2, 50
export const isPositiveInteger = (value: unknown): value is number => {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
};

// A price: a number 0 or more (also accepts text like "1500.00")
export const isValidPrice = (value: unknown): boolean => {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0;
  }
  return typeof value === "string" && /^\d+(\.\d+)?$/.test(value.trim());
};

// A date the computer can read, for example "2026-12-10T10:00:00.000Z"
export const isValidDate = (value: unknown): value is string => {
  return typeof value === "string" && value.trim() !== "" && !Number.isNaN(Date.parse(value));
};

// Turns the :id from the URL into a number, or throws 400 for ids like "abc", "0" or "-5".
// 2147483647 is the biggest number a PostgreSQL INT (SERIAL) column can hold.
export const parseId = (value: unknown): number => {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) {
    throw new AppError(400, "Invalid id");
  }
  return Number(value);
};
