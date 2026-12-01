
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    

// src/app.ts
import express from "express";
import cors from "cors";

// src/modules/auth/auth.route.ts
import { Router } from "express";

// src/modules/auth/auth.service.ts
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// src/config/db.ts
import { Pool } from "pg";

// src/config/env.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.join(process.cwd(), ".env"), quiet: true });
var config = {
  port: Number(process.env.PORT) || 5e3,
  database_url: process.env.DATABASE_URL,
  jwt_secret: process.env.JWT_SECRET,
  jwt_expires_in: process.env.JWT_EXPIRES_IN || "7d"
};
var env_default = config;

// src/config/db.ts
var pool = new Pool({
  connectionString: env_default.database_url
});
pool.on("error", (error) => {
  console.log("Database pool error:", error.message);
});
var initDB = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'attendee'
        CHECK (role IN ('attendee', 'organizer')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS events (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      category VARCHAR(100) NOT NULL,
      date TIMESTAMPTZ NOT NULL,
      location VARCHAR(255) NOT NULL,
      total_seats INT NOT NULL CHECK (total_seats > 0),
      available_seats INT NOT NULL
        CHECK (available_seats >= 0 AND available_seats <= total_seats),
      price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
      organizer_id INT NOT NULL REFERENCES users(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS bookings (
      id SERIAL PRIMARY KEY,
      event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      attendee_id INT NOT NULL REFERENCES users(id),
      tickets_booked INT NOT NULL CHECK (tickets_booked > 0),
      total_price NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),
      status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('confirmed', 'cancelled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  console.log("Database tables are ready");
};
var dbReady = null;
var ensureDB = () => {
  if (!dbReady) {
    dbReady = initDB().catch((error) => {
      dbReady = null;
      throw error;
    });
  }
  return dbReady;
};

// src/utils/AppError.ts
var AppError = class extends Error {
  statusCode;
  errors;
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    if (errors) {
      this.errors = errors;
    }
  }
};
var AppError_default = AppError;

// src/modules/auth/auth.service.ts
var signupUser = async (payload) => {
  const { name, email, password, role } = payload;
  const existing = await pool.query(`SELECT id FROM users WHERE email = $1`, [email]);
  if (existing.rowCount && existing.rowCount > 0) {
    throw new AppError_default(409, "Email is already registered");
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, hashedPassword, role ?? "attendee"]
  );
  return result.rows[0];
};
var loginUser = async (payload) => {
  const { email, password } = payload;
  const result = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
  const user = result.rows[0];
  if (!user) {
    throw new AppError_default(401, "Invalid email or password");
  }
  const isPasswordMatched = await bcrypt.compare(password, user.password);
  if (!isPasswordMatched) {
    throw new AppError_default(401, "Invalid email or password");
  }
  const token = jwt.sign({ id: user.id, role: user.role }, env_default.jwt_secret, {
    expiresIn: env_default.jwt_expires_in
  });
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
};
var authService = {
  signupUser,
  loginUser
};

// src/utils/validation.ts
var getBody = (body) => {
  if (typeof body === "object" && body !== null && !Array.isArray(body)) {
    return body;
  }
  return {};
};
var isNonEmptyString = (value) => {
  return typeof value === "string" && value.trim() !== "";
};
var isValidEmail = (value) => {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
};
var isPositiveInteger = (value) => {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
};
var isValidPrice = (value) => {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0;
  }
  return typeof value === "string" && /^\d+(\.\d+)?$/.test(value.trim());
};
var isValidDate = (value) => {
  return typeof value === "string" && value.trim() !== "" && !Number.isNaN(Date.parse(value));
};
var parseId = (value) => {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) {
    throw new AppError_default(400, "Invalid id");
  }
  return Number(value);
};

// src/modules/auth/auth.validation.ts
var validateSignup = (rawBody) => {
  const body = getBody(rawBody);
  const errors = [];
  if (!isNonEmptyString(body.name)) {
    errors.push({ field: "name", message: "Name is required" });
  }
  if (!isValidEmail(body.email)) {
    errors.push({ field: "email", message: "A valid email is required" });
  }
  if (!isNonEmptyString(body.password)) {
    errors.push({ field: "password", message: "Password is required" });
  }
  if (body.role !== void 0 && body.role !== "attendee" && body.role !== "organizer") {
    errors.push({ field: "role", message: "Role must be attendee or organizer" });
  }
  if (errors.length > 0) {
    throw new AppError_default(400, "Validation Error", errors);
  }
  const payload = {
    name: body.name.trim(),
    email: body.email,
    password: body.password
  };
  if (body.role === "attendee" || body.role === "organizer") {
    payload.role = body.role;
  }
  return payload;
};
var validateLogin = (rawBody) => {
  const body = getBody(rawBody);
  const errors = [];
  if (!isNonEmptyString(body.email)) {
    errors.push({ field: "email", message: "Email is required" });
  }
  if (!isNonEmptyString(body.password)) {
    errors.push({ field: "password", message: "Password is required" });
  }
  if (errors.length > 0) {
    throw new AppError_default(400, "Validation Error", errors);
  }
  return {
    email: body.email,
    password: body.password
  };
};

// src/utils/sendResponse.ts
var sendResponse = (res, payload) => {
  res.status(payload.statusCode).json({
    success: true,
    message: payload.message,
    data: payload.data
  });
};
var sendResponse_default = sendResponse;

// src/modules/auth/auth.controller.ts
var signup = async (req, res, next) => {
  try {
    const payload = validateSignup(req.body);
    const user = await authService.signupUser(payload);
    sendResponse_default(res, {
      statusCode: 201,
      message: "User registered successfully",
      data: user
    });
  } catch (error) {
    next(error);
  }
};
var login = async (req, res, next) => {
  try {
    const payload = validateLogin(req.body);
    const result = await authService.loginUser(payload);
    sendResponse_default(res, {
      statusCode: 200,
      message: "Login successful",
      data: result
    });
  } catch (error) {
    next(error);
  }
};
var authController = {
  signup,
  login
};

// src/modules/auth/auth.route.ts
var router = Router();
router.post("/signup", authController.signup);
router.post("/login", authController.login);
var authRoute = router;

// src/modules/event/event.route.ts
import { Router as Router2 } from "express";

// src/modules/event/event.service.ts
var findEventOrThrow = async (id) => {
  const result = await pool.query(`SELECT * FROM events WHERE id = $1`, [id]);
  const event = result.rows[0];
  if (!event) {
    throw new AppError_default(404, "Event not found");
  }
  return event;
};
var createEvent = async (payload, organizerId) => {
  const { title, description, category, date, location, total_seats, price } = payload;
  const result = await pool.query(
    `INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING *`,
    [title, description, category, date, location, total_seats, price, organizerId]
  );
  return result.rows[0];
};
var getAllEvents = async (search) => {
  if (search) {
    const result2 = await pool.query(
      `SELECT * FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [`%${search}%`]
    );
    return result2.rows;
  }
  const result = await pool.query(
    `SELECT * FROM events ORDER BY created_at DESC, id DESC`
  );
  return result.rows;
};
var getSingleEvent = async (id) => {
  const event = await findEventOrThrow(id);
  const userResult = await pool.query(
    `SELECT id, name, email FROM users WHERE id = $1`,
    [event.organizer_id]
  );
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    category: event.category,
    date: event.date,
    location: event.location,
    total_seats: event.total_seats,
    available_seats: event.available_seats,
    price: event.price,
    organizer_id: event.organizer_id,
    organizer: userResult.rows[0] ?? null,
    created_at: event.created_at,
    updated_at: event.updated_at
  };
};
var getSoldTickets = async (eventId) => {
  const result = await pool.query(
    `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId]
  );
  return Number(result.rows[0]?.sold ?? 0);
};
var updateEvent = async (id, payload, user) => {
  const event = await findEventOrThrow(id);
  if (event.organizer_id !== user.id) {
    throw new AppError_default(403, "Forbidden: you can only update your own events");
  }
  const setParts = [];
  const values = [];
  for (const [field, value] of Object.entries(payload)) {
    values.push(value);
    setParts.push(`${field} = $${values.length}`);
  }
  if (payload.total_seats !== void 0) {
    const sold = await getSoldTickets(id);
    const newAvailable = payload.total_seats - sold;
    if (newAvailable < 0) {
      throw new AppError_default(
        400,
        `total_seats cannot be lower than the ${sold} tickets already sold`
      );
    }
    values.push(newAvailable);
    setParts.push(`available_seats = $${values.length}`);
  }
  setParts.push(`updated_at = NOW()`);
  values.push(id);
  const result = await pool.query(
    `UPDATE events SET ${setParts.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values
  );
  return result.rows[0];
};
var deleteEvent = async (id, user) => {
  const event = await findEventOrThrow(id);
  if (event.organizer_id !== user.id) {
    throw new AppError_default(403, "Forbidden: you can only delete your own events");
  }
  const confirmed = await pool.query(
    `SELECT id FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1`,
    [id]
  );
  if (confirmed.rowCount && confirmed.rowCount > 0) {
    throw new AppError_default(400, "Cannot delete an event that has confirmed bookings");
  }
  await pool.query(`DELETE FROM events WHERE id = $1`, [id]);
  return null;
};
var eventService = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent
};

// src/modules/event/event.validation.ts
var UPDATABLE_FIELDS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price"
];
var checkField = (field, value, errors) => {
  if (field === "title" || field === "description" || field === "category" || field === "location") {
    if (!isNonEmptyString(value)) {
      errors.push({ field, message: `${field} is required and must be text` });
    }
  }
  if (field === "date" && !isValidDate(value)) {
    errors.push({ field, message: "date must be a valid date, for example 2026-12-10T10:00:00.000Z" });
  }
  if (field === "total_seats" && !isPositiveInteger(value)) {
    errors.push({ field, message: "total_seats must be a whole number greater than 0" });
  }
  if (field === "price" && !isValidPrice(value)) {
    errors.push({ field, message: "price must be a number 0 or greater" });
  }
};
var validateCreateEvent = (rawBody) => {
  const body = getBody(rawBody);
  const errors = [];
  for (const field of UPDATABLE_FIELDS) {
    checkField(field, body[field], errors);
  }
  if (errors.length > 0) {
    throw new AppError_default(400, "Validation Error", errors);
  }
  return {
    title: body.title.trim(),
    description: body.description.trim(),
    category: body.category.trim(),
    date: body.date,
    location: body.location.trim(),
    total_seats: body.total_seats,
    price: body.price
  };
};
var validateUpdateEvent = (rawBody) => {
  const body = getBody(rawBody);
  const errors = [];
  const payload = {};
  for (const field of UPDATABLE_FIELDS) {
    if (body[field] !== void 0) {
      checkField(field, body[field], errors);
      const value = body[field];
      payload[field] = typeof value === "string" ? value.trim() : value;
    }
  }
  if (Object.keys(payload).length === 0) {
    throw new AppError_default(400, "Validation Error", [
      { field: "body", message: `Send at least one of: ${UPDATABLE_FIELDS.join(", ")}` }
    ]);
  }
  if (errors.length > 0) {
    throw new AppError_default(400, "Validation Error", errors);
  }
  return payload;
};

// src/modules/event/event.controller.ts
var getUser = (req) => {
  if (!req.user) {
    throw new AppError_default(401, "Unauthorized access");
  }
  return req.user;
};
var createEvent2 = async (req, res, next) => {
  try {
    const user = getUser(req);
    const payload = validateCreateEvent(req.body);
    const event = await eventService.createEvent(payload, user.id);
    sendResponse_default(res, {
      statusCode: 201,
      message: "Event created successfully",
      data: event
    });
  } catch (error) {
    next(error);
  }
};
var getAllEvents2 = async (req, res, next) => {
  try {
    const search = typeof req.query.search === "string" && req.query.search.trim() !== "" ? req.query.search.trim() : void 0;
    const events = await eventService.getAllEvents(search);
    sendResponse_default(res, {
      statusCode: 200,
      message: "Events retrieved successfully",
      data: events
    });
  } catch (error) {
    next(error);
  }
};
var getSingleEvent2 = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    const event = await eventService.getSingleEvent(id);
    sendResponse_default(res, {
      statusCode: 200,
      message: "Event retrieved successfully",
      data: event
    });
  } catch (error) {
    next(error);
  }
};
var updateEvent2 = async (req, res, next) => {
  try {
    const user = getUser(req);
    const id = parseId(req.params.id);
    const payload = validateUpdateEvent(req.body);
    const event = await eventService.updateEvent(id, payload, user);
    sendResponse_default(res, {
      statusCode: 200,
      message: "Event updated successfully",
      data: event
    });
  } catch (error) {
    next(error);
  }
};
var deleteEvent2 = async (req, res, next) => {
  try {
    const user = getUser(req);
    const id = parseId(req.params.id);
    const result = await eventService.deleteEvent(id, user);
    sendResponse_default(res, {
      statusCode: 200,
      message: "Event deleted successfully",
      data: result
    });
  } catch (error) {
    next(error);
  }
};
var eventController = {
  createEvent: createEvent2,
  getAllEvents: getAllEvents2,
  getSingleEvent: getSingleEvent2,
  updateEvent: updateEvent2,
  deleteEvent: deleteEvent2
};

// src/middleware/auth.middleware.ts
import jwt2 from "jsonwebtoken";
var auth = (...roles) => {
  return (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) {
        throw new AppError_default(401, "Unauthorized access: token is missing");
      }
      const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : authHeader.trim();
      if (!token) {
        throw new AppError_default(401, "Unauthorized access: token is missing");
      }
      let decoded;
      try {
        decoded = jwt2.verify(token, env_default.jwt_secret);
      } catch {
        throw new AppError_default(401, "Unauthorized access: invalid or expired token");
      }
      const id = decoded.id;
      const role = decoded.role;
      if (typeof id !== "number" || role !== "attendee" && role !== "organizer") {
        throw new AppError_default(401, "Unauthorized access: invalid token");
      }
      req.user = { id, role };
      if (roles.length > 0 && !roles.includes(role)) {
        throw new AppError_default(403, "Forbidden: you do not have permission to do this");
      }
      next();
    } catch (error) {
      next(error);
    }
  };
};
var auth_middleware_default = auth;

// src/types/index.ts
var USER_ROLE = {
  attendee: "attendee",
  organizer: "organizer"
};

// src/modules/event/event.route.ts
var router2 = Router2();
router2.post("/", auth_middleware_default(USER_ROLE.organizer), eventController.createEvent);
router2.get("/", eventController.getAllEvents);
router2.get("/:id", eventController.getSingleEvent);
router2.patch("/:id", auth_middleware_default(), eventController.updateEvent);
router2.delete("/:id", auth_middleware_default(), eventController.deleteEvent);
var eventRoute = router2;

// src/modules/booking/booking.route.ts
import { Router as Router3 } from "express";

// src/modules/booking/booking.service.ts
var createBooking = async (payload, user) => {
  const { event_id, tickets_booked } = payload;
  const eventResult = await pool.query(`SELECT * FROM events WHERE id = $1`, [event_id]);
  const event = eventResult.rows[0];
  if (!event) {
    throw new AppError_default(404, "Event not found");
  }
  if (event.organizer_id === user.id) {
    throw new AppError_default(403, "Forbidden: organizers cannot book their own events");
  }
  if (new Date(event.date).getTime() < Date.now()) {
    throw new AppError_default(400, "This event has already taken place");
  }
  if (event.available_seats < tickets_booked) {
    throw new AppError_default(400, "Insufficient available seats for this event");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const seatResult = await client.query(
      `UPDATE events
       SET available_seats = available_seats - $1, updated_at = NOW()
       WHERE id = $2 AND available_seats >= $1
       RETURNING price`,
      [tickets_booked, event_id]
    );
    if (seatResult.rowCount === 0) {
      throw new AppError_default(400, "Insufficient available seats for this event");
    }
    const price = seatResult.rows[0].price;
    const bookingResult = await client.query(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3, $4::numeric * $5::int, 'confirmed')
       RETURNING *`,
      [event_id, user.id, tickets_booked, price, tickets_booked]
    );
    await client.query("COMMIT");
    return bookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var getMyBookings = async (user) => {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title, e.date, e.location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [user.id]
  );
  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.title,
      date: row.date,
      location: row.location
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at
  }));
};
var cancelBooking = async (bookingId, user) => {
  const bookingResult = await pool.query(`SELECT * FROM bookings WHERE id = $1`, [
    bookingId
  ]);
  const booking = bookingResult.rows[0];
  if (!booking) {
    throw new AppError_default(404, "Booking not found");
  }
  if (booking.attendee_id !== user.id) {
    throw new AppError_default(403, "Forbidden: you can only cancel your own bookings");
  }
  if (booking.status === "cancelled") {
    throw new AppError_default(409, "This booking is already cancelled");
  }
  const eventResult = await pool.query(`SELECT date FROM events WHERE id = $1`, [
    booking.event_id
  ]);
  const event = eventResult.rows[0];
  if (event && new Date(event.date).getTime() < Date.now()) {
    throw new AppError_default(400, "Cannot cancel a booking after the event has started");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      `UPDATE bookings
       SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1 AND status = 'confirmed'
       RETURNING *`,
      [bookingId]
    );
    if (updated.rowCount === 0) {
      throw new AppError_default(409, "This booking is already cancelled");
    }
    await client.query(
      `UPDATE events
       SET available_seats = available_seats + $1, updated_at = NOW()
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id]
    );
    await client.query("COMMIT");
    return updated.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
var bookingService = {
  createBooking,
  getMyBookings,
  cancelBooking
};

// src/modules/booking/booking.validation.ts
var validateCreateBooking = (rawBody) => {
  const body = getBody(rawBody);
  const errors = [];
  if (!isPositiveInteger(body.event_id)) {
    errors.push({ field: "event_id", message: "event_id must be a whole number of 1 or more" });
  }
  if (!isPositiveInteger(body.tickets_booked)) {
    errors.push({ field: "tickets_booked", message: "Must be at least 1" });
  }
  if (errors.length > 0) {
    throw new AppError_default(400, "Validation Error", errors);
  }
  return {
    event_id: body.event_id,
    tickets_booked: body.tickets_booked
  };
};

// src/modules/booking/booking.controller.ts
var getUser2 = (req) => {
  if (!req.user) {
    throw new AppError_default(401, "Unauthorized access");
  }
  return req.user;
};
var createBooking2 = async (req, res, next) => {
  try {
    const user = getUser2(req);
    const payload = validateCreateBooking(req.body);
    const booking = await bookingService.createBooking(payload, user);
    sendResponse_default(res, {
      statusCode: 201,
      message: "Tickets booked successfully",
      data: booking
    });
  } catch (error) {
    next(error);
  }
};
var getMyBookings2 = async (req, res, next) => {
  try {
    const user = getUser2(req);
    const bookings = await bookingService.getMyBookings(user);
    sendResponse_default(res, {
      statusCode: 200,
      message: "Bookings retrieved successfully",
      data: bookings
    });
  } catch (error) {
    next(error);
  }
};
var cancelBooking2 = async (req, res, next) => {
  try {
    const user = getUser2(req);
    const id = parseId(req.params.id);
    const booking = await bookingService.cancelBooking(id, user);
    sendResponse_default(res, {
      statusCode: 200,
      message: "Booking cancelled successfully",
      data: booking
    });
  } catch (error) {
    next(error);
  }
};
var bookingController = {
  createBooking: createBooking2,
  getMyBookings: getMyBookings2,
  cancelBooking: cancelBooking2
};

// src/modules/booking/booking.route.ts
var router3 = Router3();
router3.post("/", auth_middleware_default(), bookingController.createBooking);
router3.get("/", auth_middleware_default(), bookingController.getMyBookings);
router3.patch("/:id/cancel", auth_middleware_default(), bookingController.cancelBooking);
var bookingRoute = router3;

// src/middleware/error.middleware.ts
var notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found"
  });
};
var globalErrorHandler = (err, req, res, next) => {
  let statusCode = 500;
  let message = "Something went wrong";
  let errors;
  if (err instanceof AppError_default) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (err instanceof SyntaxError && "body" in err) {
    statusCode = 400;
    message = "Invalid JSON in request body";
  } else if (typeof err === "object" && err !== null && "code" in err) {
    const code = err.code;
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
    console.error(err);
  }
  res.status(statusCode).json({
    success: false,
    message,
    ...errors ? { errors } : {}
  });
};

// src/app.ts
var app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "EventHive API is running"
  });
});
app.use("/api/v1", async (req, res, next) => {
  try {
    await ensureDB();
    next();
  } catch (error) {
    next(error);
  }
});
app.use("/api/v1/auth", authRoute);
app.use("/api/v1/events", eventRoute);
app.use("/api/v1/bookings", bookingRoute);
app.use(notFound);
app.use(globalErrorHandler);
var app_default = app;

// src/server.ts
var main = async () => {
  app_default.listen(env_default.port, () => {
    console.log(`EventHive server is running on port ${env_default.port}`);
  });
  if (!process.env.VERCEL) {
    try {
      await ensureDB();
    } catch (error) {
      console.log("Failed to connect to the database", error);
    }
  }
};
main();
var server_default = app_default;
export {
  server_default as default
};
//# sourceMappingURL=server.js.map