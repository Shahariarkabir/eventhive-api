import type { NextFunction, Request, Response } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import config from "../config/env";
import AppError from "../utils/AppError";
import type { TRole } from "../types";

// auth() checks the token. auth("organizer") also checks the role.
// (Module 9-3 to 9-7: auth middleware and RBAC, Module 1-9: rest parameters)
const auth = (...roles: TRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // 1. The token must be in the Authorization header
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        throw new AppError(401, "Unauthorized access: token is missing");
      }

      // 2. Accept both "Bearer <token>" and just "<token>"
      const token = authHeader.toLowerCase().startsWith("bearer ")
        ? authHeader.slice(7).trim()
        : authHeader.trim();

      if (!token) {
        throw new AppError(401, "Unauthorized access: token is missing");
      }

      // 3. Verify the token. A wrong, changed or expired token throws an error.
      let decoded: JwtPayload;
      try {
        decoded = jwt.verify(token, config.jwt_secret) as JwtPayload;
      } catch {
        throw new AppError(401, "Unauthorized access: invalid or expired token");
      }

      const id = decoded.id;
      const role = decoded.role;
      if (typeof id !== "number" || (role !== "attendee" && role !== "organizer")) {
        throw new AppError(401, "Unauthorized access: invalid token");
      }

      // 4. Save the user on the request so controllers can use req.user.id
      req.user = { id, role };

      // 5. Logged in, but the wrong role, is 403 (not 401)
      if (roles.length > 0 && !roles.includes(role)) {
        throw new AppError(403, "Forbidden: you do not have permission to do this");
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

export default auth;
