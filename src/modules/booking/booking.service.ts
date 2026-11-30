import { pool } from "../../config/db";
import AppError from "../../utils/AppError";
import type { TAuthUser } from "../../types";
import type { IEvent } from "../event/event.interface";
import type { IBooking, ICreateBookingPayload } from "./booking.interface";

// POST /api/v1/bookings
const createBooking = async (payload: ICreateBookingPayload, user: TAuthUser) => {
  const { event_id, tickets_booked } = payload;

  // Rules 1 to 4, in the order the spec gives them
  const eventResult = await pool.query<IEvent>(`SELECT * FROM events WHERE id = $1`, [event_id]);
  const event = eventResult.rows[0];

  if (!event) {
    throw new AppError(404, "Event not found");
  }
  if (event.organizer_id === user.id) {
    throw new AppError(403, "Forbidden: organizers cannot book their own events");
  }
  if (new Date(event.date).getTime() < Date.now()) {
    throw new AppError(400, "This event has already taken place");
  }
  if (event.available_seats < tickets_booked) {
    throw new AppError(400, "Insufficient available seats for this event");
  }

  // Rules 5 and 6 change two tables, so they run in a transaction:
  // BEGIN ... COMMIT saves both changes together, ROLLBACK cancels both if anything fails.
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // "AND available_seats >= $1" makes sure two people booking at the same moment
    // can never push the seats below 0
    const seatResult = await client.query(
      `UPDATE events
       SET available_seats = available_seats - $1, updated_at = NOW()
       WHERE id = $2 AND available_seats >= $1
       RETURNING price`,
      [tickets_booked, event_id],
    );
    if (seatResult.rowCount === 0) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    // total_price = price * tickets, calculated by PostgreSQL so the 2 decimals stay exact
    const price = seatResult.rows[0].price;
    const bookingResult = await client.query<IBooking>(
      `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
       VALUES ($1, $2, $3, $4::numeric * $5::int, 'confirmed')
       RETURNING *`,
      [event_id, user.id, tickets_booked, price, tickets_booked],
    );

    await client.query("COMMIT");
    return bookingResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release(); // give the connection back to the pool
  }
};

// GET /api/v1/bookings: only the logged-in user's bookings, newest first
const getMyBookings = async (user: TAuthUser) => {
  const result = await pool.query(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id AS event_id, e.title, e.date, e.location
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.attendee_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [user.id],
  );

  // Put the event columns inside a nested "event" object, as the spec shows
  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.title,
      date: row.date,
      location: row.location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

// PATCH /api/v1/bookings/:id/cancel
const cancelBooking = async (bookingId: number, user: TAuthUser) => {
  // Rule 1: 404 first, then 403
  const bookingResult = await pool.query<IBooking>(`SELECT * FROM bookings WHERE id = $1`, [
    bookingId,
  ]);
  const booking = bookingResult.rows[0];

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }
  if (booking.attendee_id !== user.id) {
    throw new AppError(403, "Forbidden: you can only cancel your own bookings");
  }

  // Rule 2: already cancelled
  if (booking.status === "cancelled") {
    throw new AppError(409, "This booking is already cancelled");
  }

  // Rule 3: the event already happened
  const eventResult = await pool.query<IEvent>(`SELECT date FROM events WHERE id = $1`, [
    booking.event_id,
  ]);
  const event = eventResult.rows[0];
  if (event && new Date(event.date).getTime() < Date.now()) {
    throw new AppError(400, "Cannot cancel a booking after the event has started");
  }

  // Rule 4: cancel the booking and give the seats back, together in one transaction
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // "AND status = 'confirmed'" stops the same booking being cancelled twice at the same moment
    const updated = await client.query<IBooking>(
      `UPDATE bookings
       SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1 AND status = 'confirmed'
       RETURNING *`,
      [bookingId],
    );
    if (updated.rowCount === 0) {
      throw new AppError(409, "This booking is already cancelled");
    }

    await client.query(
      `UPDATE events
       SET available_seats = available_seats + $1, updated_at = NOW()
       WHERE id = $2`,
      [booking.tickets_booked, booking.event_id],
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

export const bookingService = {
  createBooking,
  getMyBookings,
  cancelBooking,
};
