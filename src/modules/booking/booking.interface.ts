// A row from the bookings table.
// total_price is a string (for example "3000.00") because NUMERIC comes back as text from pg.
export interface IBooking {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  total_price: string;
  status: "confirmed" | "cancelled";
  created_at: Date;
  updated_at: Date;
}

// What the user sends to book tickets
export interface ICreateBookingPayload {
  event_id: number;
  tickets_booked: number;
}
