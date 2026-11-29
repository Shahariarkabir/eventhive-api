import AppError from "../../utils/AppError";
import { getBody, isNonEmptyString, isValidEmail } from "../../utils/validation";
import type { TFieldError } from "../../types";
import type { ILoginPayload, ISignupPayload } from "./auth.interface";

// Checks the signup body. Returns clean data, or throws a 400 with the list of problems.
export const validateSignup = (rawBody: unknown): ISignupPayload => {
  const body = getBody(rawBody);
  const errors: TFieldError[] = [];

  if (!isNonEmptyString(body.name)) {
    errors.push({ field: "name", message: "Name is required" });
  }
  if (!isValidEmail(body.email)) {
    errors.push({ field: "email", message: "A valid email is required" });
  }
  if (!isNonEmptyString(body.password)) {
    errors.push({ field: "password", message: "Password is required" });
  }
  // role is optional, but if it is sent it must be attendee or organizer
  if (body.role !== undefined && body.role !== "attendee" && body.role !== "organizer") {
    errors.push({ field: "role", message: "Role must be attendee or organizer" });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  const payload: ISignupPayload = {
    name: (body.name as string).trim(),
    email: body.email as string,
    password: body.password as string,
  };
  if (body.role === "attendee" || body.role === "organizer") {
    payload.role = body.role;
  }
  return payload;
};

// Checks the login body
export const validateLogin = (rawBody: unknown): ILoginPayload => {
  const body = getBody(rawBody);
  const errors: TFieldError[] = [];

  if (!isNonEmptyString(body.email)) {
    errors.push({ field: "email", message: "Email is required" });
  }
  if (!isNonEmptyString(body.password)) {
    errors.push({ field: "password", message: "Password is required" });
  }

  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }

  return {
    email: body.email as string,
    password: body.password as string,
  };
};
