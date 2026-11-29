import type { NextFunction, Request, Response } from "express";
import { authService } from "./auth.service";
import { validateLogin, validateSignup } from "./auth.validation";
import sendResponse from "../../utils/sendResponse";

// POST /api/v1/auth/signup
const signup = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = validateSignup(req.body);
    const user = await authService.signupUser(payload);

    sendResponse(res, {
      statusCode: 201,
      message: "User registered successfully",
      data: user,
    });
  } catch (error) {
    next(error); // the global error handler sends the error response
  }
};

// POST /api/v1/auth/login
const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payload = validateLogin(req.body);
    const result = await authService.loginUser(payload);

    sendResponse(res, {
      statusCode: 200,
      message: "Login successful",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const authController = {
  signup,
  login,
};
