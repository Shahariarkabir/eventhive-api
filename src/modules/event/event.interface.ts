// A row from the events table, exactly as PostgreSQL returns it.
// price is a string (for example "1500.00") because NUMERIC comes back as text from pg.
export interface IEvent {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

// What the organizer sends to create an event
export interface ICreateEventPayload {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number | string;
}

// For update, every field is optional (Module 3-10: utility types, Partial)
export type IUpdateEventPayload = Partial<ICreateEventPayload>;
