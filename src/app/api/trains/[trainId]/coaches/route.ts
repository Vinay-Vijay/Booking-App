import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureAvailability } from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ trainId: string }> }
) {
  try {
    const { trainId } = await params;
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date");

    if (!date) {
      return NextResponse.json({ error: "date is required" }, { status: 400 });
    }

    const db = getDb();

    const train = db.prepare("SELECT * FROM trains WHERE id = ?").get(trainId) as {
      id: number; train_number: string; train_name: string;
    } | undefined;

    if (!train) {
      return NextResponse.json({ error: "Train not found" }, { status: 404 });
    }

    const coaches = db.prepare(`
      SELECT c.id, c.coach_type, c.total_seats, c.tatkal_seats, c.base_price,
             COALESCE(sa.confirmed_booked, 0) as confirmed_booked,
             COALESCE(sa.waitlist_count, 0) as waitlist_count,
             COALESCE(sa.tatkal_booked, 0) as tatkal_booked
      FROM coaches c
      LEFT JOIN seat_availability sa ON sa.coach_id = c.id AND sa.journey_date = ?
      WHERE c.train_id = ?
    `).all(date, trainId) as Array<{
      id: number; coach_type: string; total_seats: number; tatkal_seats: number;
      base_price: number; confirmed_booked: number; waitlist_count: number; tatkal_booked: number;
    }>;

    coaches.forEach((c) => ensureAvailability(c.id, date));

    // Check Tatkal window: 10:00–10:30 AM IST
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffset);
    const hours = istNow.getUTCHours();
    const minutes = istNow.getUTCMinutes();
    const totalMinutes = hours * 60 + minutes;
    const tatkalOpen = totalMinutes >= 600 && totalMinutes < 630; // 10:00-10:30

    // Tatkal only for tomorrow
    const tomorrow = new Date(Date.now() + istOffset);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];
    const isTatkalDate = date === tomorrowStr;

    const coachDetails = coaches.map((c) => {
      const regularSeats = c.total_seats - (c.coach_type === "GEN" ? 0 : c.tatkal_seats);
      const available = Math.max(0, regularSeats - c.confirmed_booked);
      const tatkalAvailable = (c.coach_type !== "GEN" && tatkalOpen && isTatkalDate)
        ? Math.max(0, c.tatkal_seats - c.tatkal_booked)
        : 0;

      return {
        id: c.id,
        type: c.coach_type,
        totalSeats: c.total_seats,
        tatkalSeats: c.tatkal_seats,
        basePrice: c.base_price,
        available,
        waitlist: c.waitlist_count,
        tatkalAvailable,
        tatkalPrice: Math.round(c.base_price * 1.3),
      };
    });

    return NextResponse.json({
      train,
      coaches: coachDetails,
      tatkalOpen,
      isTatkalDate,
      date,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
