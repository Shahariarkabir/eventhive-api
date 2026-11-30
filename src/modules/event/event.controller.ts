import type { NextFunction, Request, Response } from "express";
import { eventService } from "./event.service";
import { validateCreateEvent, validateUpdateEvent } from "./event.validation";
import sendResponse from "../../utils/sendResponse";
import AppError from "../../utils/AppError";
import { parseId } from "../../utils/validation";
import type { TAuthUser } from "../../types";

// The auth middleware always sets req.user before these run.
// This small check also makes TypeScript sure that req.user is not undefined.
const getUser = (req: Request): TAuthUser => {
  if (!req.user) {
    throw new AppError(401, "Unauthorized access");
  }
  return req.user;
};

// POST /api/v1/events
const createEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getUser(req);
    const payload = validateCreateEvent(req.body);
    const event = await eventService.createEvent(payload, user.id);

    sendResponse(res, {
      statusCode: 201,
      message: "Event created successfully",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/events
const getAllEvents = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search =
      typeof req.query.search === "string" && req.query.search.trim() !== ""
        ? req.query.search.trim()
        : undefined;
    const events = await eventService.getAllEvents(search);

    sendResponse(res, {
      statusCode: 200,
      message: "Events retrieved successfully",
      data: events,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/v1/events/:id
const getSingleEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.params.id);
    const event = await eventService.getSingleEvent(id);

    sendResponse(res, {
      statusCode: 200,
      message: "Event retrieved successfully",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/v1/events/:id
const updateEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getUser(req);
    const id = parseId(req.params.id);
    const payload = validateUpdateEvent(req.body);
    const event = await eventService.updateEvent(id, payload, user);

    sendResponse(res, {
      statusCode: 200,
      message: "Event updated successfully",
      data: event,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/v1/events/:id
const deleteEvent = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = getUser(req);
    const id = parseId(req.params.id);
    const result = await eventService.deleteEvent(id, user);

    sendResponse(res, {
      statusCode: 200,
      message: "Event deleted successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};
