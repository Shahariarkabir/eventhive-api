import { Router } from "express";
import { bookingController } from "./booking.controller";
import auth from "../../middleware/auth.middleware";

const router = Router();

// Mounted at /api/v1/bookings in app.ts. Every booking route needs a logged-in user
// (attendee or organizer), so auth() is used without a role.
router.post("/", auth(), bookingController.createBooking);
router.get("/", auth(), bookingController.getMyBookings);
router.patch("/:id/cancel", auth(), bookingController.cancelBooking);

export const bookingRoute = router;
