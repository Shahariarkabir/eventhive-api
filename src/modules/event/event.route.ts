import { Router } from "express";
import { eventController } from "./event.controller";
import auth from "../../middleware/auth.middleware";
import { USER_ROLE } from "../../types";

const router = Router();

// Mounted at /api/v1/events in app.ts

// Only organizers can create events
router.post("/", auth(USER_ROLE.organizer), eventController.createEvent);

// Public
router.get("/", eventController.getAllEvents);
router.get("/:id", eventController.getSingleEvent);

// Any logged-in user passes auth(); the service then checks 404 first and
// ownership (403) second, as the spec requires. Attendees never own events, so they get 403.
router.patch("/:id", auth(), eventController.updateEvent);
router.delete("/:id", auth(), eventController.deleteEvent);

export const eventRoute = router;
