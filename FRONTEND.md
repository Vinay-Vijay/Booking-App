# RailBook — Frontend Documentation

## Overview

The frontend is a **Next.js 14** application using the **App Router**, written in **TypeScript** with **CSS Modules** for component-scoped styling. It communicates with the backend exclusively via Next.js API routes.

---

## Tech Stack

| Technology | Purpose |
|---|---|
| Next.js 14 (App Router) | Framework, routing, SSR |
| TypeScript | Type safety |
| CSS Modules | Component-scoped styles |
| Next.js Middleware | JWT auth enforcement |

---

## Project Structure

```
src/
├── app/
│   ├── layout.tsx              # Root layout — metadata, global font
│   ├── globals.css             # Global design system (tokens, resets, utilities)
│   ├── page.tsx                # / — Landing page (Login/Signup)
│   ├── page.module.css
│   ├── dashboard/
│   │   ├── page.tsx            # /dashboard — Train search
│   │   └── page.module.css
│   ├── results/
│   │   ├── page.tsx            # /results — Train list
│   │   └── page.module.css
│   ├── seat-select/
│   │   ├── page.tsx            # /seat-select — Passenger details
│   │   └── page.module.css
│   ├── payment/
│   │   ├── page.tsx            # /payment — Payment gateway + countdown
│   │   └── page.module.css
│   ├── my-bookings/
│   │   ├── page.tsx            # /my-bookings — Booking history
│   │   └── page.module.css
│   └── api/                    # API routes (see Backend docs)
└── middleware.ts               # JWT route guard
```

---

## Pages

### `/` — Landing Page
- Two-column layout: hero section + auth card
- Tab-based Login / Signup forms
- On success: JWT cookie is set server-side, redirect to `/dashboard`
- If user already has a valid JWT → middleware redirects to `/dashboard`

### `/dashboard` — Train Search
- Protected route (requires auth)
- Station autocomplete using `<datalist>` for 20 major Indian stations
- Swap origin/destination button
- Date picker (today → 90 days ahead)
- Quick popular route shortcuts
- Navigates to `/results?from=&to=&date=`

### `/results` — Train Results
- Fetches `GET /api/trains/search?from=&to=&date=`
- Shows each train with:
  - Timing display (departure → arrival, duration)
  - Day of week chips (highlights which days the train runs)
  - Per-coach cards with availability badges
  - Book / Waitlist / Tatkal buttons
- Tatkal button visible only when `tatkalAvailable > 0`
- Clicking a Book button navigates to `/seat-select?coachId=&ticketType=&price=&date=`

### `/seat-select` — Passenger Details
- Form: Passenger Name, Age, Gender
- Booking summary sidebar (class, date, type, price)
- On submit: calls `POST /api/bookings/initiate` — creates `PENDING_PAYMENT` lock
- On success: navigates to `/payment?bookingId=&pnr=&seat=&amount=...`

### `/payment` — Payment
- **10-minute countdown** timer with progress bar
- If timer hits 0: redirect to `/dashboard` (seat lock auto-expires)
- Payment method tabs: Credit/Debit Card, UPI, Net Banking
- On "Pay Now": calls `POST /api/bookings/confirm`
  - If successful → shows **success ticket card** with PNR
  - If failed → shows error screen
- Success ticket shows: PNR, passenger name, seat, class, date, amount

### `/my-bookings` — Booking History
- Fetches `GET /api/bookings/my-bookings`
- Stats bar: upcoming tickets, cancelled tickets, total spent
- Filter tabs: All / Active / Cancelled
- Per-booking card with full details (PNR, seat, class, type, amount)
- Waitlisted tickets show current WL position with auto-promote note
- Cancel button → `POST /api/bookings/cancel/:id` → list refreshes

---

## Authentication Guard

**`src/middleware.ts`** runs on every request using the **Edge Runtime**:

```
Public routes:  /  /api/auth/signup  /api/auth/login
Protected pages: /dashboard /results /seat-select /payment /my-bookings
Protected APIs:  /api/trains/* /api/bookings/* /api/auth/logout
```

- Reads JWT from **httpOnly cookie** (`irctc_token`)
- Verifies using `jose` (Edge-compatible, not Node.js `jsonwebtoken`)
- Redirects unauthenticated page requests to `/`
- Returns 401 JSON for unauthenticated API requests
- Redirects logged-in users away from `/` to `/dashboard`
- Attaches user info (`x-user-id`, `x-user-email`, `x-user-name`) as request headers for API routes

---

## Design System (`globals.css`)

### Color Palette
| Token | Value | Usage |
|---|---|---|
| `--bg-primary` | `#070b14` | Page background |
| `--bg-card` | `rgba(255,255,255,0.04)` | Card backgrounds |
| `--accent-primary` | `#3b82f6` | Buttons, links, highlights |
| `--accent-secondary` | `#6366f1` | Gradient secondary |
| `--success` | `#22c55e` | Confirmed badges |
| `--warning` | `#f59e0b` | Waitlist badges |
| `--danger` | `#ef4444` | Error, cancel |
| `--purple` | `#a855f7` | Tatkal badges |

### Key Utility Classes
| Class | Description |
|---|---|
| `.card` | Glassmorphism card with hover lift |
| `.btn-primary` | Gradient blue button with glow |
| `.btn-outline` | Transparent border button |
| `.btn-danger` | Red tinted cancel button |
| `.badge-confirmed` | Green confirmed status |
| `.badge-waitlist` | Amber waitlist status |
| `.badge-tatkal` | Purple Tatkal status |
| `.badge-cancelled` | Red cancelled status |
| `.form-input` | Dark styled input with focus glow |
| `.alert-error/success/warning/info` | Contextual alerts |
| `.animate-in` | Fade + slide up entry animation |

### Typography
- Font: **Inter** (Google Fonts, 300–900 weights)
- Heading: 700–900 weight
- Body: 400–500 weight

---

## Running the Application

```bash
# Install dependencies
cd booking-app
npm install

# Start development server
npm run dev
# App available at http://localhost:3000

# Build for production
npm run build
npm start
```

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `JWT_SECRET` | `irctc-clone-super-secret-key-2024` | JWT signing secret |
| `NODE_ENV` | `development` | Enables secure cookies in production |

Create a `.env.local` file to override:
```env
JWT_SECRET=your-super-secret-key-here
```

---

## Notes

- All forms have unique `id` attributes for browser testing and accessibility
- Session data is not stored in `localStorage` — auth uses httpOnly cookies only
- Tatkal availability shown on results page but enforced server-side only
- The database file (`booking.db`) is auto-created on first server request
