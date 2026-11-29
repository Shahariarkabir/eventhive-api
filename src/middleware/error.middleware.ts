import type { NextFunction, Request, Response } from "express";
import AppError from "../utils/AppError";
import type { TFieldError } from "../types";

// Runs when no route matched the URL
export const notFound = (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
};

// Global error handler (Module 9-8). Express knows it is an error handler
// because it has 4 parameters. Every error in any layer ends up here.
export const globalErrorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  let statusCode = 500;
  let message = "Something went wrong";
  let errors: TFieldError[] | undefined;

  // Narrowing (Module 2-7): find out what kind of error this is
  if (err instanceof AppError) {
    // Errors we threw on purpose
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (err instanceof SyntaxError && "body" in err) {
    // The request body was not valid JSON
    statusCode = 400;
    message = "Invalid JSON in request body";
  } else if (typeof err === "object" && err !== null && "code" in err) {
    // PostgreSQL errors have a "code". We never send the raw SQL error.
    const code = (err as { code: string }).code;
    if (code === "23505") {
      statusCode = 409;
      message = "Email is already registered";
    } else if (code === "22P02" || code === "23514" || code === "22008" || code === "22003") {
      statusCode = 400;
      message = "Invalid input data";
    } else {
      console.error(err);
    }
  } else {
    // Something we did not expect: log it on the server only
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
  });
};
