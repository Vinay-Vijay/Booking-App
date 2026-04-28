import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const userId = req.headers.get("x-user-id");
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { bookingId } = await req.json();
    if (!bookingId) return NextResponse.json({ error: "bookingId required" }, { status: 400 });

    const db = getDb();

    const confirm = db.transaction(() => {
      const booking = db.prepare(`
        SELECT * FROM bookings WHERE id = ? AND user_id = ? AND status = 'PENDING_PAYMENT'
      `).get(bookingId, userId) as {
        id: number; pnr: string; payment_lock_expires: string;
        ticket_type: string; seat_number: string; amount_paid: number;
      } | undefined;

      if (!booking) throw new Error("Booking not found or already expired");

      // Check lock hasn't expired
      const lockExpiry = new Date(booking.payment_lock_expires + "Z");
      if (lockExpiry < new Date()) {
        throw new Error("Payment window expired. Please try again.");
      }

      db.prepare("UPDATE bookings SET status = 'ACTIVE' WHERE id = ?").run(bookingId);

      return booking;
    });

    const booking = confirm();
    return NextResponse.json({ success: true, booking });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
