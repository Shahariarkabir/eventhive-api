# EventHive API

EventHive is the backend for an event and ticket booking platform. Organizers create and manage events, and attendees browse events, book tickets and cancel their bookings. Every booking checks seat availability and calculates the total price automatically.

Built for Programming Hero Level 2 (Batch 8), Assignment 2.

- **Live API:** https://eventhive-api-nine.vercel.app
- **Interview video:** https://youtu.be/9AP0TGXaoHQ

## Tech stack

| Part | Used |
| --- | --- |
| Runtime | Node.js 22+ |
| Language | TypeScript (strict mode) |
| Framework | Express 5 |
| Database | PostgreSQL on Neon, using the native `pg` Pool and raw parameterized SQL (no ORM) |
| Auth | JSON Web Tokens (`jsonwebtoken`) and password hashing with `bcryptjs` (10 salt rounds) |
| Build | `tsup`, deployed on Vercel |

## Features

- Signup and login with hashed passwords and JWT tokens
- Two roles: `attendee` and `organizer`, with role checks in middleware
- Organizers create, update and delete their own events
- Public event list with case-insensitive search on title and description
- Ticket booking with seat checks, automatic `total_price`, and protection against two people taking the last seat at the same time
- Booking history and cancellation, which gives the seats back to the event
- One central error handler with a custom `AppError` class; no stack traces or SQL errors are ever sent to the client
- Database rules enforced in PostgreSQL too (`CHECK`, `UNIQUE`, `NOT NULL`, foreign keys)

## Project structure

```text
src/
├── app.ts                  Express app, routes, error handlers
├── server.ts               Connects to the database, creates tables, starts the server
├── config/
│   ├── env.ts              Reads .env
│   └── db.ts               pg Pool and table creation
├── middleware/
│   ├── auth.middleware.ts  Token check and role check
│   └── error.middleware.ts 404 handler and global error handler
├── types/                  Shared types and the req.user declaration
├── utils/                  AppError, sendResponse, validation helpers
└── modules/
    ├── auth/               signup, login
    ├── event/              create, list, search, get one, update, delete
    └── booking/            book, my bookings, cancel
```

Each module has its own `route` → `controller` → `service` files, plus `validation` and `interface` files.

## Setup

1. Clone the repository and install packages:
   ```bash
   git clone https://github.com/Shahariarkabir/eventhive-api.git
   cd eventhive-api
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your own values (see below).
3. Start the development server:
   ```bash
   npm run dev
   ```
   The tables are created automatically on first start.

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run dev` | Runs `src/server.ts` with auto-restart |
| `npm run build` | Builds `dist/server.js` with tsup |
| `npm start` | Runs the built `dist/server.js` |
| `npm run typecheck` | Checks the TypeScript code without building |

## Environment variables

See `.env.example`:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/neondb?sslmode=require
JWT_SECRET=change_me_to_a_long_random_string
JWT_EXPIRES_IN=7d
PORT=5000
```

## Authentication

Protected endpoints need the token from login in the `Authorization` header. Both forms work:

```
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

The token payload is `{ "id": <user id>, "role": "<role>" }`. A missing, invalid or expired token returns `401`. A valid token with the wrong role returns `403`.

## API endpoints

Base URL: `/api/v1`

| # | Method | Endpoint | Access |
| --- | --- | --- | --- |
| 1 | POST | `/auth/signup` | Public |
| 2 | POST | `/auth/login` | Public |
| 3 | POST | `/events` | Organizer |
| 4 | GET | `/events` and `/events?search=...` | Public |
| 5 | GET | `/events/:id` | Public |
| 6 | PATCH | `/events/:id` | Organizer who created the event |
| 7 | DELETE | `/events/:id` | Organizer who created the event |
| 8 | POST | `/bookings` | Any logged-in user |
| 9 | GET | `/bookings` | Any logged-in user (own bookings only) |
| 10 | PATCH | `/bookings/:id/cancel` | The user who made the booking |

### 1. Signup: `POST /api/v1/auth/signup`

Request (`role` is optional, `attendee` by default, can be `attendee` or `organizer`):

```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

Response `201`:

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@eventhive.com",
    "role": "organizer",
    "created_at": "2026-11-15T10:00:00.000Z",
    "updated_at": "2026-11-15T10:00:00.000Z"
  }
}
```

Errors: `400` validation · `409` email already registered

### 2. Login: `POST /api/v1/auth/login`

Request:

```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```

Response `200`:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com", "role": "organizer" }
  }
}
```

Errors: `400` validation · `401` wrong email or password

### 3. Create event: `POST /api/v1/events`

Request:

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

Response `201`:

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "Deep dive into enterprise TS patterns and modular design.",
    "category": "tech",
    "date": "2026-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2026-11-15T10:30:00.000Z",
    "updated_at": "2026-11-15T10:30:00.000Z"
  }
}
```

`organizer_id` comes from the token, never from the body. `available_seats` starts equal to `total_seats`.

Errors: `400` validation · `401` · `403` not an organizer

### 4. Get all events: `GET /api/v1/events`

Optional `?search=` does a case-insensitive match on `title` or `description`. Results are newest first. Response `200` with `"message": "Events retrieved successfully"` and `data` as a list of events (an empty list when nothing matches).

### 5. Get one event: `GET /api/v1/events/:id`

Response `200` with `"message": "Event retrieved successfully"`. The event also includes its organizer:

```json
"organizer": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com" }
```

Errors: `400` invalid id · `404` event not found

### 6. Update event: `PATCH /api/v1/events/:id`

Send any of `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (at least one). Only the fields sent are changed.

```json
{ "title": "TypeScript Masterclass", "total_seats": 60 }
```

Seat rule: when `total_seats` changes, `available_seats = new total_seats - tickets already sold` (confirmed bookings). If that would be below 0, the request is rejected with `400`. Changing `price` does not change existing bookings.

Response `200` with `"message": "Event updated successfully"` and the updated event.

Errors: `400` validation, empty body or total below tickets sold · `401` · `403` not the owner · `404` event not found

### 7. Delete event: `DELETE /api/v1/events/:id`

An event with confirmed bookings cannot be deleted (`400`). Cancelled bookings are deleted together with the event.

```json
{ "success": true, "message": "Event deleted successfully", "data": null }
```

Errors: `400` has confirmed bookings · `401` · `403` not the owner · `404` event not found

### 8. Book tickets: `POST /api/v1/bookings`

```json
{ "event_id": 1, "tickets_booked": 2 }
```

Checks, in order: event exists (`404`), not the organizer's own event (`403`), event date not passed (`400`), enough seats (`400`). Then `total_price = price × tickets_booked` and the seats are reduced.

Response `201`:

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z",
    "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

### 9. My bookings: `GET /api/v1/bookings`

Returns only the logged-in user's bookings, newest first:

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2026-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2026-11-15T11:15:00.000Z"
    }
  ]
}
```

Errors: `401`

### 10. Cancel booking: `PATCH /api/v1/bookings/:id/cancel`

Checks, in order: booking exists (`404`), belongs to the user (`403`), not already cancelled (`409`), event not started (`400`). The tickets go back to the event's `available_seats`.

Response `200` with `"message": "Booking cancelled successfully"` and the booking with `"status": "cancelled"`.

Errors: `400` invalid id or event already started · `401` · `403` · `404` · `409` already cancelled

## Error format

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

Business-rule errors (for example not enough seats) return `success: false` with a clear `message`.
