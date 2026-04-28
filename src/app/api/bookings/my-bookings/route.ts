import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const userId = req.headers.get("x-user-id");
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = getDb();

    const bookings = db.prepare(`
      SELECT b.*, c.coach_type, c.base_price,
             t.train_number, t.train_name, t.departure_time, t.arrival_time, t.source, t.destination
      FROM bookings b
      JOIN coaches c ON c.id = b.coach_id
      JOIN trains t ON t.id = c.train_id
      WHERE b.user_id = ? AND b.status IN ('ACTIVE', 'CANCELLED')
      ORDER BY b.booked_at DESC
    `).all(userId) as Array<Record<string, unknown>>;

    return NextResponse.json({ bookings });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
