import type { NextFunction, Request, Response } from "express";
import { bookingService } from "./booking.service";
import { validateCreateBooking } from "./booking.validation";
import sendResponse from "../../utils/sendResponse";
import AppError from "../../utils/AppError";
import { parseId } from "../../utils/validation";
import type { TAuthUser } from "../../types";

// The auth middleware always sets req.user before these run
const getUser = (req: Request): TAuthUser => {
  if (!req.user) {
    throw new AppError(401, "Unauthorized access");
  }
  return req.user;
};

// POST /api/v1/bookings
const createBooking = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getUser(req);
    const payload = validateCreateBooking(req.body);
    const booking = await bookingService.createBooking(payload, user);

    sendResponse(res, {
      statusCode: 201,
      message: "Tickets booked successfully",
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/bookings
const getMyBookings = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getUser(req);
    const bookings = await bookingService.getMyBookings(user);

    sendResponse(res, {
      statusCode: 200,
      message: "Bookings retrieved successfully",
      data: bookings,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/bookings/:id/cancel
const cancelBooking = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getUser(req);
    const id = parseId(req.params.id);
    const booking = await bookingService.cancelBooking(id, user);

    sendResponse(res, {
      statusCode: 200,
      message: "Booking cancelled successfully",
      data: booking,
    });
  } catch (error) {
    next(error);
  }
};

export const bookingController = {
  createBooking,
  getMyBookings,
  cancelBooking,
};
