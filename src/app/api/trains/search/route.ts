import { NextRequest, NextResponse } from "next/server";
import { getDb, ensureAvailability } from "@/lib/db";

interface TrainRow {
  id: number;
  train_number: string;
  train_name: string;
  source: string;
  destination: string;
  departure_time: string;
  arrival_time: string;
  duration: string;
  days_of_week: string;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from")?.trim();
    const to = searchParams.get("to")?.trim();
    const date = searchParams.get("date");

    if (!from || !to || !date) {
      return NextResponse.json({ error: "from, to, and date are required" }, { status: 400 });
    }

    const db = getDb();

    // Find trains that have both 'from' and 'to' as stops, in the right order
    const trains = db.prepare(`
      SELECT DISTINCT t.*
      FROM trains t
      JOIN train_stops s1 ON s1.train_id = t.id AND LOWER(s1.station) LIKE LOWER(?)
      JOIN train_stops s2 ON s2.train_id = t.id AND LOWER(s2.station) LIKE LOWER(?)
      WHERE s1.sequence < s2.sequence
    `).all(`%${from}%`, `%${to}%`) as TrainRow[];

    // Filter by day of week
    const journeyDate = new Date(date);
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const dayOfWeek = dayNames[journeyDate.getDay()];

    const filtered = trains.filter((t) => {
      const days: string[] = JSON.parse(t.days_of_week);
      return days.includes(dayOfWeek);
    });

    // Get coach summary for each train
    const results = filtered.map((train) => {
      const coaches = db.prepare(`
        SELECT c.id, c.coach_type, c.total_seats, c.tatkal_seats, c.base_price,
               COALESCE(sa.confirmed_booked, 0) as confirmed_booked,
               COALESCE(sa.waitlist_count, 0) as waitlist_count,
               COALESCE(sa.tatkal_booked, 0) as tatkal_booked
        FROM coaches c
        LEFT JOIN seat_availability sa ON sa.coach_id = c.id AND sa.journey_date = ?
        WHERE c.train_id = ?
      `).all(date, train.id) as Array<{
        id: number; coach_type: string; total_seats: number; tatkal_seats: number;
        base_price: number; confirmed_booked: number; waitlist_count: number; tatkal_booked: number;
      }>;

      // Ensure availability rows exist
      coaches.forEach((c) => ensureAvailability(c.id, date));

      const coachSummary = coaches.map((c) => {
        const regularSeats = c.total_seats - (c.coach_type === "GEN" ? 0 : c.tatkal_seats);
        const available = Math.max(0, regularSeats - c.confirmed_booked);
        return {
          id: c.id,
          type: c.coach_type,
          available,
          waitlist: c.waitlist_count,
          tatkalAvailable: c.coach_type !== "GEN" ? Math.max(0, c.tatkal_seats - c.tatkal_booked) : 0,
          price: c.base_price,
        };
      });

      return {
        ...train,
        days_of_week: JSON.parse(train.days_of_week),
        coaches: coachSummary,
      };
    });

    return NextResponse.json({ trains: results, date });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
