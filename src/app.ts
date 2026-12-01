import express, {
  type Application,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import { authRoute } from "./modules/auth/auth.route";
import { eventRoute } from "./modules/event/event.route";
import { bookingRoute } from "./modules/booking/booking.route";
import { globalErrorHandler, notFound } from "./middleware/error.middleware";
import { ensureDB } from "./config/db";

const app: Application = express();

// Middlewares that run on every request (Module 9-1)
app.use(cors());
app.use(express.json()); // reads JSON request bodies into req.body
app.use(express.urlencoded({ extended: true }));

// Root route, a quick check that the server is alive
app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "EventHive API is running",
  });
});

// Before any API route runs, make sure the tables exist.
// This matters on Vercel: the server there is started fresh (and paused) between
// requests, so the first API request after a start waits here for initDB() to finish.
app.use("/api/v1", async (req: Request, res: Response, next: NextFunction) => {
  try {
    await ensureDB();
    next();
  } catch (error) {
    next(error);
  }
});

// Module routes (Module 8-3: modular pattern)
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);
app.use("/api/v1/bookings", bookingRoute);

// These two must come last: unknown routes, then the global error handler
app.use(notFound);
app.use(globalErrorHandler);

export default app;
