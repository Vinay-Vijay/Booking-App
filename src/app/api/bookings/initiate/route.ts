import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureAvailability } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

function generatePNR(): string {
  const digits = "0123456789";
  let pnr = "";
  for (let i = 0; i < 10; i++) pnr += digits[Math.floor(Math.random() * 10)];
  return pnr;
}

export async function POST(req: NextRequest) {
  try {
    const userId = req.headers.get("x-user-id");
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { coachId, journeyDate, passengerName, passengerAge, passengerGender, ticketType } =
      await req.json();

    if (!coachId || !journeyDate || !passengerName || !passengerAge || !passengerGender || !ticketType) {
      return NextResponse.json({ error: "All passenger fields are required" }, { status: 400 });
    }

    if (!["CONFIRMED", "WAITLIST", "TATKAL"].includes(ticketType)) {
      return NextResponse.json({ error: "Invalid ticket type" }, { status: 400 });
    }

    const db = getDb();

    // Clean expired locks first
    db.prepare(`
      UPDATE bookings SET status = 'CANCELLED' WHERE status = 'PENDING_PAYMENT'
      AND payment_lock_expires < datetime('now')
    `).run();

    // Re-sync availability counts after expired lock cleanup
    db.prepare(`
      UPDATE seat_availability SET confirmed_booked = (
        SELECT COUNT(*) FROM bookings
        WHERE coach_id = seat_availability.coach_id
        AND journey_date = seat_availability.journey_date
        AND ticket_type = 'CONFIRMED'
        AND status = 'ACTIVE'
      )
    `).run();

    ensureAvailability(coachId, journeyDate);

    // Use a transaction for atomic check + reserve
    const initiate = db.transaction(() => {
      const coach = db.prepare(`
        SELECT c.*, sa.confirmed_booked, sa.waitlist_count, sa.tatkal_booked
        FROM coaches c
        JOIN seat_availability sa ON sa.coach_id = c.id AND sa.journey_date = ?
        WHERE c.id = ?
      `).get(journeyDate, coachId) as {
        id: number; coach_type: string; total_seats: number; tatkal_seats: number;
        base_price: number; confirmed_booked: number; waitlist_count: number; tatkal_booked: number;
      } | undefined;

      if (!coach) throw new Error("Coach not found");

      // Tatkal window check
      if (ticketType === "TATKAL") {
        if (coach.coach_type === "GEN") throw new Error("Tatkal not available for General class");

        const now = new Date();
        const istOffset = 5.5 * 60 * 60 * 1000;
        const istNow = new Date(now.getTime() + istOffset);
        const totalMinutes = istNow.getUTCHours() * 60 + istNow.getUTCMinutes();
        if (totalMinutes < 600 || totalMinutes >= 630) {
          throw new Error("Tatkal booking is only available between 10:00 AM and 10:30 AM IST");
        }

        const tomorrow = new Date(Date.now() + istOffset);
        tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
        const tomorrowStr = tomorrow.toISOString().split("T")[0];
        if (journeyDate !== tomorrowStr) {
          throw new Error("Tatkal tickets can only be booked for tomorrow's journey");
        }

        if (coach.tatkal_booked >= coach.tatkal_seats) {
          throw new Error("Tatkal quota exhausted");
        }
      }

      const regularCapacity = coach.total_seats - (coach.coach_type === "GEN" ? 0 : coach.tatkal_seats);
      const confirmedAvailable = regularCapacity - coach.confirmed_booked;

      let seatNumber: string;
      let finalTicketType = ticketType;
      let waitlistPosition: number | null = null;
      let amount = coach.base_price;

      if (ticketType === "TATKAL") {
        seatNumber = `T${coach.tatkal_booked + 1}`;
        amount = Math.round(coach.base_price * 1.3);
      } else if (ticketType === "CONFIRMED" && confirmedAvailable > 0) {
        seatNumber = `${coach.coach_type}${coach.confirmed_booked + 1}`;
      } else if (ticketType === "WAITLIST" || confirmedAvailable <= 0) {
        finalTicketType = "WAITLIST";
        waitlistPosition = coach.waitlist_count + 1;
        seatNumber = `WL-${waitlistPosition}`;
      } else {
        throw new Error("Invalid booking state");
      }

      const pnr = generatePNR();
      const lockExpires = new Date(Date.now() + 10 * 60 * 1000).toISOString().replace("T", " ").slice(0, 19);

      const result = db.prepare(`
        INSERT INTO bookings (user_id, coach_id, journey_date, passenger_name, passenger_age,
          passenger_gender, seat_number, ticket_type, waitlist_position, status, pnr,
          amount_paid, payment_lock_expires)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_PAYMENT', ?, ?, ?)
      `).run(
        userId, coachId, journeyDate, passengerName, passengerAge, passengerGender,
        seatNumber, finalTicketType, waitlistPosition, pnr, amount, lockExpires
      );

      // Update availability
      if (finalTicketType === "TATKAL") {
        db.prepare(`UPDATE seat_availability SET tatkal_booked = tatkal_booked + 1 WHERE coach_id = ? AND journey_date = ?`)
          .run(coachId, journeyDate);
      } else if (finalTicketType === "CONFIRMED") {
        db.prepare(`UPDATE seat_availability SET confirmed_booked = confirmed_booked + 1 WHERE coach_id = ? AND journey_date = ?`)
          .run(coachId, journeyDate);
      } else {
        db.prepare(`UPDATE seat_availability SET waitlist_count = waitlist_count + 1 WHERE coach_id = ? AND journey_date = ?`)
          .run(coachId, journeyDate);
      }

      return { bookingId: result.lastInsertRowid, pnr, seatNumber, ticketType: finalTicketType, amount, waitlistPosition };
    });

    const booking = initiate();
    return NextResponse.json({ success: true, booking });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal server error";
    console.error(err);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
