import { Router } from "express";
import { authController } from "./auth.controller";

const router = Router();

// Mounted at /api/v1/auth in app.ts
router.post("/signup", authController.signup);
router.post("/login", authController.login);

export const authRoute = router;
