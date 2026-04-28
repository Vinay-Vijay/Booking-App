import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const userId = req.headers.get("x-user-id");
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { bookingId } = await params;
    const db = getDb();

    const cancelAndPromote = db.transaction(() => {
      const booking = db.prepare(`
        SELECT b.*, c.coach_type FROM bookings b
        JOIN coaches c ON c.id = b.coach_id
        WHERE b.id = ? AND b.user_id = ? AND b.status = 'ACTIVE'
      `).get(bookingId, userId) as {
        id: number; coach_id: number; journey_date: string;
        ticket_type: string; seat_number: string; waitlist_position: number | null;
        coach_type: string;
      } | undefined;

      if (!booking) throw new Error("Booking not found or already cancelled");

      // Cancel this booking
      db.prepare("UPDATE bookings SET status = 'CANCELLED' WHERE id = ?").run(bookingId);

      // Update availability counts
      if (booking.ticket_type === "CONFIRMED") {
        db.prepare(`
          UPDATE seat_availability SET confirmed_booked = MAX(0, confirmed_booked - 1)
          WHERE coach_id = ? AND journey_date = ?
        `).run(booking.coach_id, booking.journey_date);

        // Promote the first waitlisted booking
        const firstWaitlisted = db.prepare(`
          SELECT * FROM bookings
          WHERE coach_id = ? AND journey_date = ? AND ticket_type = 'WAITLIST' AND status = 'ACTIVE'
          ORDER BY waitlist_position ASC LIMIT 1
        `).get(booking.coach_id, booking.journey_date) as {
          id: number; waitlist_position: number; coach_id: number; journey_date: string; coach_type: string;
        } | undefined;

        if (firstWaitlisted) {
          const newSeatNumber = booking.seat_number;
          db.prepare(`
            UPDATE bookings SET ticket_type = 'CONFIRMED', seat_number = ?, waitlist_position = NULL, status = 'ACTIVE'
            WHERE id = ?
          `).run(newSeatNumber, firstWaitlisted.id);

          // Shift all remaining waitlist positions down by 1
          db.prepare(`
            UPDATE bookings SET waitlist_position = waitlist_position - 1,
            seat_number = 'WL-' || CAST(waitlist_position - 1 AS TEXT)
            WHERE coach_id = ? AND journey_date = ? AND ticket_type = 'WAITLIST'
            AND status = 'ACTIVE' AND waitlist_position > ?
          `).run(booking.coach_id, booking.journey_date, firstWaitlisted.waitlist_position);

          // Update waitlist count
          db.prepare(`
            UPDATE seat_availability SET waitlist_count = MAX(0, waitlist_count - 1)
            WHERE coach_id = ? AND journey_date = ?
          `).run(booking.coach_id, booking.journey_date);

          // Re-increment confirmed (promoted passenger)
          db.prepare(`
            UPDATE seat_availability SET confirmed_booked = confirmed_booked + 1
            WHERE coach_id = ? AND journey_date = ?
          `).run(booking.coach_id, booking.journey_date);
        }
      } else if (booking.ticket_type === "WAITLIST") {
        db.prepare(`
          UPDATE seat_availability SET waitlist_count = MAX(0, waitlist_count - 1)
          WHERE coach_id = ? AND journey_date = ?
        `).run(booking.coach_id, booking.journey_date);

        // Shift positions
        db.prepare(`
          UPDATE bookings SET waitlist_position = waitlist_position - 1,
          seat_number = 'WL-' || CAST(waitlist_position - 1 AS TEXT)
          WHERE coach_id = ? AND journey_date = ? AND ticket_type = 'WAITLIST'
          AND status = 'ACTIVE' AND waitlist_position > ?
        `).run(booking.coach_id, booking.journey_date, booking.waitlist_position);
      } else if (booking.ticket_type === "TATKAL") {
        db.prepare(`
          UPDATE seat_availability SET tatkal_booked = MAX(0, tatkal_booked - 1)
          WHERE coach_id = ? AND journey_date = ?
        `).run(booking.coach_id, booking.journey_date);
      }

      return { success: true };
    });

    const result = cancelAndPromote();
    return NextResponse.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
