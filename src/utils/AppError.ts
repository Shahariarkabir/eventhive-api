import type { TFieldError } from "../types";

// Our own error class (Module 3-4: inheritance, AppError extends Error).
// Any layer can throw it with the right status code, for example
//   throw new AppError(404, "Event not found");
// and the error middleware turns it into the JSON response.
class AppError extends Error {
  statusCode: number;
  errors?: TFieldError[];

  constructor(statusCode: number, message: string, errors?: TFieldError[]) {
    super(message);
    this.statusCode = statusCode;
    if (errors) {
      this.errors = errors;
    }
  }
}

export default AppError;
