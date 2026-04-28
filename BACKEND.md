# RailBook — Backend Documentation

## Overview

The backend is implemented as **Next.js 14 API Routes** (App Router), using:
- **SQLite** (via `better-sqlite3`) as the database — zero-config, file-based
- **JWT** (via `jose`) for authentication
- **bcryptjs** for password hashing
- All routes run in the **Node.js runtime** (not Edge) to support native SQLite bindings

---

## Tech Stack

| Technology | Purpose |
|---|---|
| Next.js API Routes | HTTP request handling |
| better-sqlite3 | SQLite database (synchronous, fast) |
| jose | JWT sign/verify (Edge + Node.js compatible) |
| bcryptjs | Password hashing (cost factor 12) |
| uuid | PNR generation |

---

## Project Structure

```
src/
├── lib/
│   ├── db.ts           # DB singleton, schema init, seed data
│   └── auth.ts         # JWT sign/verify, cookie helpers
├── middleware.ts        # Next.js Edge Middleware (route protection)
└── app/api/
    ├── auth/
    │   ├── signup/route.ts
    │   ├── login/route.ts
    │   └── logout/route.ts
    ├── trains/
    │   ├── search/route.ts
    │   └── [trainId]/coaches/route.ts
    └── bookings/
        ├── initiate/route.ts
        ├── confirm/route.ts
        ├── cancel/[bookingId]/route.ts
        └── my-bookings/route.ts
```

---

## Database Schema

### `users`
```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
```

### `trains`
```sql
CREATE TABLE trains (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  train_number TEXT UNIQUE NOT NULL,
  train_name TEXT NOT NULL,
  source TEXT NOT NULL,
  destination TEXT NOT NULL,
  departure_time TEXT NOT NULL,   -- "HH:MM"
  arrival_time TEXT NOT NULL,     -- "HH:MM"
  duration TEXT NOT NULL,          -- "Xh Ym"
  days_of_week TEXT NOT NULL       -- JSON array e.g. ["Mon","Wed","Fri"]
);
```

### `train_stops`
```sql
CREATE TABLE train_stops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  train_id INTEGER NOT NULL REFERENCES trains(id),
  station TEXT NOT NULL,
  sequence INTEGER NOT NULL
);
```
Trains are searchable by any intermediate station pair (not just source/dest), using a self-join on `train_stops`.

### `coaches`
```sql
CREATE TABLE coaches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  train_id INTEGER NOT NULL REFERENCES trains(id),
  coach_type TEXT NOT NULL CHECK(coach_type IN ('GEN','SL','3AC','2AC','1AC')),
  total_seats INTEGER NOT NULL,
  tatkal_seats INTEGER NOT NULL DEFAULT 10,
  base_price REAL NOT NULL
);
```

### `seat_availability`
```sql
CREATE TABLE seat_availability (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coach_id INTEGER NOT NULL REFERENCES coaches(id),
  journey_date TEXT NOT NULL,    -- "YYYY-MM-DD"
  confirmed_booked INTEGER NOT NULL DEFAULT 0,
  waitlist_count INTEGER NOT NULL DEFAULT 0,
  tatkal_booked INTEGER NOT NULL DEFAULT 0,
  UNIQUE(coach_id, journey_date)
);
```
Rows are created on-demand when a search is made (via `ensureAvailability()`).

### `bookings`
```sql
CREATE TABLE bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  coach_id INTEGER NOT NULL REFERENCES coaches(id),
  journey_date TEXT NOT NULL,
  passenger_name TEXT NOT NULL,
  passenger_age INTEGER NOT NULL,
  passenger_gender TEXT NOT NULL,
  seat_number TEXT NOT NULL,          -- e.g. "SL42", "WL-3", "T1"
  ticket_type TEXT NOT NULL CHECK(ticket_type IN ('CONFIRMED','WAITLIST','TATKAL')),
  waitlist_position INTEGER,          -- NULL unless WAITLIST
  status TEXT NOT NULL DEFAULT 'ACTIVE'
         CHECK(status IN ('ACTIVE','CANCELLED','PENDING_PAYMENT')),
  pnr TEXT UNIQUE NOT NULL,           -- 10-digit numeric string
  amount_paid REAL NOT NULL DEFAULT 0,
  booked_at TEXT DEFAULT (datetime('now')),
  payment_lock_expires TEXT           -- ISO datetime, NULL after confirmed
);
```

---

## API Reference

### Auth — Public Routes

#### `POST /api/auth/signup`
**Request:**
```json
{ "name": "Rahul Kumar", "email": "rahul@example.com", "password": "secret123" }
```
**Response (200):**
```json
{ "success": true, "user": { "id": 1, "name": "Rahul Kumar", "email": "rahul@example.com" } }
```
Sets `irctc_token` httpOnly cookie.

**Errors:** `400` missing fields | `400` password < 6 chars | `409` email taken

---

#### `POST /api/auth/login`
**Request:**
```json
{ "email": "rahul@example.com", "password": "secret123" }
```
**Response (200):**
```json
{ "success": true, "user": { "id": 1, "name": "Rahul Kumar", "email": "rahul@example.com" } }
```
**Errors:** `401` invalid credentials

---

#### `POST /api/auth/logout`
Clears the `irctc_token` cookie. Returns `{ "success": true }`.

---

### Trains — Protected Routes

#### `GET /api/trains/search?from=&to=&date=`
Finds trains where both stations exist as stops (in correct order), filtered by day of week.

**Query params:**
| Param | Type | Example |
|---|---|---|
| `from` | string | `New Delhi` |
| `to` | string | `Mumbai Central` |
| `date` | string | `2026-05-01` |

**Response:**
```json
{
  "trains": [{
    "id": 1,
    "train_number": "12951",
    "train_name": "Mumbai Rajdhani Express",
    "source": "New Delhi",
    "destination": "Mumbai Central",
    "departure_time": "16:25",
    "arrival_time": "08:35",
    "duration": "16h 10m",
    "days_of_week": ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],
    "coaches": [{
      "id": 5,
      "type": "3AC",
      "available": 42,
      "waitlist": 0,
      "tatkalAvailable": 0,
      "price": 1500
    }]
  }]
}
```

---

#### `GET /api/trains/:trainId/coaches?date=`
Returns detailed coach availability for a specific train + date.
Includes `tatkalOpen` (boolean) and `isTatkalDate` (boolean).

---

### Bookings — Protected Routes

#### `POST /api/bookings/initiate`
Atomically reserves a seat. Creates a `PENDING_PAYMENT` booking with 10-minute TTL.

**Request:**
```json
{
  "coachId": 5,
  "journeyDate": "2026-05-01",
  "passengerName": "Rahul Kumar",
  "passengerAge": 28,
  "passengerGender": "Male",
  "ticketType": "CONFIRMED"
}
```
**Response:**
```json
{
  "success": true,
  "booking": {
    "bookingId": 42,
    "pnr": "7823649012",
    "seatNumber": "3AC23",
    "ticketType": "CONFIRMED",
    "amount": 1500,
    "waitlistPosition": null
  }
}
```
**Errors:** `400` tatkal window closed | `400` tatkal date mismatch | `400` tatkal quota exhausted

---

#### `POST /api/bookings/confirm`
Finalizes a `PENDING_PAYMENT` booking after successful payment.

**Request:** `{ "bookingId": 42 }`

**Response:** `{ "success": true, "booking": { ... } }`

**Errors:** `400` booking not found | `400` payment window expired

---

#### `POST /api/bookings/cancel/:bookingId`
Cancels an active booking. If it was CONFIRMED, atomically promotes the first WAITLIST booking.

**Cancellation + Promotion Logic:**
1. Set booking `status = CANCELLED`
2. Decrement `seat_availability.confirmed_booked`
3. Find first WAITLIST booking (`ORDER BY waitlist_position ASC`)
4. Promote: `ticket_type = CONFIRMED`, inherit freed `seat_number`, `waitlist_position = NULL`
5. Shift remaining WL positions down by 1
6. Decrement `waitlist_count`, increment `confirmed_booked`

**Response:** `{ "success": true }`

---

#### `GET /api/bookings/my-bookings`
Returns all `ACTIVE` and `CANCELLED` bookings for the authenticated user, joined with train + coach info.

---

## Business Rules

### Ticket Types

| Type | Condition | Quota |
|---|---|---|
| CONFIRMED | `confirmed_booked < (total_seats - tatkal_seats)` | Regular seats |
| WAITLIST | Confirmed quota full | Unlimited |
| TATKAL | 10:00–10:30 AM IST, next-day journey only | `tatkal_seats` per coach |

### Tatkal Rules
- Server enforces time window strictly (not client-side)
- Price = `base_price × 1.3` (30% surcharge)
- Not available for General class
- Date must be exactly **tomorrow** in IST

### Race Condition Safety
- `POST /api/bookings/initiate` wraps seat check + booking insert in a **SQLite transaction**
- Expired `PENDING_PAYMENT` locks cleaned up before each initiate call
- `payment_lock_expires` TTL = 10 minutes from initiation

### Seat Numbering
| Type | Format | Example |
|---|---|---|
| Confirmed | `{coach_type}{n}` | `3AC23` |
| Waitlist | `WL-{position}` | `WL-3` |
| Tatkal | `T{n}` | `T5` |

---

## Seed Data

20 trains are seeded on first startup covering routes:
- New Delhi ↔ Howrah Junction (Rajdhani, Duronto)
- New Delhi ↔ Mumbai Central (Rajdhani)
- New Delhi ↔ Bangalore City (Rajdhani, Karnataka Express)
- New Delhi ↔ Chennai Central (Tamil Nadu Express, Grand Trunk)
- New Delhi ↔ Patna Junction
- New Delhi ↔ Varanasi Junction
- New Delhi ↔ Amritsar Junction
- New Delhi ↔ Lucknow
- New Delhi ↔ Thiruvananthapuram Central (Kerala Express)
- Mumbai Central ↔ Chennai Central
- Mumbai CST ↔ Pune Junction (Deccan Queen)
- Howrah Junction ↔ Mumbai CST (Garib Rath)
- Bangalore City ↔ Chennai Central (Shatabdi)

All trains have 5 coach types (GEN, SL, 3AC, 2AC, 1AC) with pricing based on estimated distance.

---

## Running the Server

```bash
cd booking-app
npm install
npm run dev     # http://localhost:3000
```

The SQLite database (`booking.db`) is created automatically on first request.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `JWT_SECRET` | `irctc-clone-super-secret-key-2024` | HMAC signing secret |
| `NODE_ENV` | `development` | Enables `Secure` cookie flag in production |

`.env.local`:
```env
JWT_SECRET=your-super-secret-production-key
```

---

## Testing the API

```bash
# Signup
curl -c cookies.txt -X POST http://localhost:3000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@test.com","password":"test123"}'

# Search trains
curl -b cookies.txt "http://localhost:3000/api/trains/search?from=New+Delhi&to=Mumbai+Central&date=2026-05-10"

# Initiate booking
curl -b cookies.txt -X POST http://localhost:3000/api/bookings/initiate \
  -H "Content-Type: application/json" \
  -d '{"coachId":5,"journeyDate":"2026-05-10","passengerName":"Test User","passengerAge":28,"passengerGender":"Male","ticketType":"CONFIRMED"}'

# Confirm booking (replace 1 with returned bookingId)
curl -b cookies.txt -X POST http://localhost:3000/api/bookings/confirm \
  -H "Content-Type: application/json" \
  -d '{"bookingId":1}'

# View bookings
curl -b cookies.txt http://localhost:3000/api/bookings/my-bookings

# Cancel booking
curl -b cookies.txt -X POST http://localhost:3000/api/bookings/cancel/1

# Logout
curl -b cookies.txt -c cookies.txt -X POST http://localhost:3000/api/auth/logout
```
