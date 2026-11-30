import { pool } from "../../config/db";
import AppError from "../../utils/AppError";
import type { TAuthUser } from "../../types";
import type { ICreateEventPayload, IEvent, IUpdateEventPayload } from "./event.interface";

// Finds one event or throws 404 (used by get, update and delete)
const findEventOrThrow = async (id: number): Promise<IEvent> => {
  const result = await pool.query<IEvent>(`SELECT * FROM events WHERE id = $1`, [id]);
  const event = result.rows[0];
  if (!event) {
    throw new AppError(404, "Event not found");
  }
  return event;
};

// POST /api/v1/events
// organizer_id comes from the token (req.user.id), never from the body
const createEvent = async (payload: ICreateEventPayload, organizerId: number) => {
  const { title, description, category, date, location, total_seats, price } = payload;

  const result = await pool.query<IEvent>(
    `INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING *`,
    [title, description, category, date, location, total_seats, price, organizerId],
  );

  return result.rows[0];
};

// GET /api/v1/events and GET /api/v1/events?search=TypeScript
const getAllEvents = async (search?: string) => {
  if (search) {
    // ILIKE = case-insensitive. The % signs are added to the VALUE, not to the SQL text.
    const result = await pool.query<IEvent>(
      `SELECT * FROM events
       WHERE title ILIKE $1 OR description ILIKE $1
       ORDER BY created_at DESC, id DESC`,
      [`%${search}%`],
    );
    return result.rows;
  }

  const result = await pool.query<IEvent>(
    `SELECT * FROM events ORDER BY created_at DESC, id DESC`,
  );
  return result.rows;
};

// GET /api/v1/events/:id
// Two simple queries, then we build the organizer object in TypeScript (allowed by the spec)
const getSingleEvent = async (id: number) => {
  const event = await findEventOrThrow(id);

  const userResult = await pool.query(
    `SELECT id, name, email FROM users WHERE id = $1`,
    [event.organizer_id],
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
    updated_at: event.updated_at,
  };
};

// Total tickets already sold (confirmed bookings only)
const getSoldTickets = async (eventId: number): Promise<number> => {
  const result = await pool.query(
    `SELECT COALESCE(SUM(tickets_booked), 0) AS sold
     FROM bookings
     WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return Number(result.rows[0]?.sold ?? 0);
};

// PATCH /api/v1/events/:id
const updateEvent = async (id: number, payload: IUpdateEventPayload, user: TAuthUser) => {
  // Spec order: 404 first, then 403
  const event = await findEventOrThrow(id);
  if (event.organizer_id !== user.id) {
    throw new AppError(403, "Forbidden: you can only update your own events");
  }

  // Build "SET title = $1, total_seats = $2, ..." only from the fields that were sent.
  // The column names come from our own list in event.validation.ts, never from the user,
  // and every value is a $ parameter, so this is safe from SQL injection.
  const setParts: string[] = [];
  const values: unknown[] = [];

  for (const [field, value] of Object.entries(payload)) {
    values.push(value);
    setParts.push(`${field} = $${values.length}`);
  }

  // Seat rule: available = new total - tickets already sold
  if (payload.total_seats !== undefined) {
    const sold = await getSoldTickets(id);
    const newAvailable = payload.total_seats - sold;
    if (newAvailable < 0) {
      throw new AppError(
        400,
        `total_seats cannot be lower than the ${sold} tickets already sold`,
      );
    }
    values.push(newAvailable);
    setParts.push(`available_seats = $${values.length}`);
  }

  setParts.push(`updated_at = NOW()`);
  values.push(id);

  const result = await pool.query<IEvent>(
    `UPDATE events SET ${setParts.join(", ")} WHERE id = $${values.length} RETURNING *`,
    values,
  );

  return result.rows[0];
};

// DELETE /api/v1/events/:id
const deleteEvent = async (id: number, user: TAuthUser) => {
  const event = await findEventOrThrow(id);
  if (event.organizer_id !== user.id) {
    throw new AppError(403, "Forbidden: you can only delete your own events");
  }

  // Events with confirmed bookings cannot be deleted
  const confirmed = await pool.query(
    `SELECT id FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1`,
    [id],
  );
  if (confirmed.rowCount && confirmed.rowCount > 0) {
    throw new AppError(400, "Cannot delete an event that has confirmed bookings");
  }

  // Cancelled bookings are removed with the event (ON DELETE CASCADE in db.ts)
  await pool.query(`DELETE FROM events WHERE id = $1`, [id]);
  return null;
};

export const eventService = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};
