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
