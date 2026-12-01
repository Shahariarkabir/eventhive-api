import { Pool } from "pg";
import config from "./env";

// One shared connection pool for the whole app (Module 7-5).
// Every query in the project goes through this pool.
export const pool = new Pool({
  connectionString: config.database_url,
});

// If an idle connection drops (for example the database went to sleep),
// log it instead of letting the error crash the server.
pool.on("error", (error) => {
  console.log("Database pool error:", error.message);
});

// Creates the three tables if they do not exist yet (Module 7-5, 8-5).
// The rules from the assignment are also enforced here with CHECK, UNIQUE,
// NOT NULL and FOREIGN KEY, so bad data can never be saved, even by mistake.
export const initDB = async () => {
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

  // ON DELETE CASCADE: when an event is deleted, its (cancelled) bookings go with it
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

// Remembers the single initDB() run, so the tables are only created once per server start.
let dbReady: Promise<void> | null = null;

// Any part of the app can await this before using the database.
// The first call runs initDB(); later calls reuse the same promise.
// If it fails, the promise is cleared so the next request tries again.
export const ensureDB = (): Promise<void> => {
  if (!dbReady) {
    dbReady = initDB().catch((error: unknown) => {
      dbReady = null;
      throw error;
    });
  }
  return dbReady;
};
