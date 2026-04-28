import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DB_PATH = path.join(process.cwd(), "booking.db");

let db: Database.Database;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initSchema();
    seedData();
  }
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS trains (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      train_number TEXT UNIQUE NOT NULL,
      train_name TEXT NOT NULL,
      source TEXT NOT NULL,
      destination TEXT NOT NULL,
      departure_time TEXT NOT NULL,
      arrival_time TEXT NOT NULL,
      duration TEXT NOT NULL,
      days_of_week TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS train_stops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      train_id INTEGER NOT NULL REFERENCES trains(id),
      station TEXT NOT NULL,
      sequence INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coaches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      train_id INTEGER NOT NULL REFERENCES trains(id),
      coach_type TEXT NOT NULL CHECK(coach_type IN ('GEN','SL','3AC','2AC','1AC')),
      total_seats INTEGER NOT NULL,
      tatkal_seats INTEGER NOT NULL DEFAULT 10,
      base_price REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS seat_availability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      coach_id INTEGER NOT NULL REFERENCES coaches(id),
      journey_date TEXT NOT NULL,
      confirmed_booked INTEGER NOT NULL DEFAULT 0,
      waitlist_count INTEGER NOT NULL DEFAULT 0,
      tatkal_booked INTEGER NOT NULL DEFAULT 0,
      UNIQUE(coach_id, journey_date)
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      coach_id INTEGER NOT NULL REFERENCES coaches(id),
      journey_date TEXT NOT NULL,
      passenger_name TEXT NOT NULL,
      passenger_age INTEGER NOT NULL,
      passenger_gender TEXT NOT NULL,
      seat_number TEXT NOT NULL,
      ticket_type TEXT NOT NULL CHECK(ticket_type IN ('CONFIRMED','WAITLIST','TATKAL')),
      waitlist_position INTEGER,
      status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','CANCELLED','PENDING_PAYMENT')),
      pnr TEXT UNIQUE NOT NULL,
      amount_paid REAL NOT NULL DEFAULT 0,
      booked_at TEXT DEFAULT (datetime('now')),
      payment_lock_expires TEXT
    );

    CREATE TABLE IF NOT EXISTS seed_done (
      id INTEGER PRIMARY KEY,
      done INTEGER DEFAULT 0
    );
  `);
}

function seedData() {
  const seeded = db.prepare("SELECT done FROM seed_done WHERE id = 1").get() as
    | { done: number }
    | undefined;
  if (seeded?.done) return;

  const trainsData = [
    {
      number: "12301",
      name: "Howrah Rajdhani Express",
      src: "New Delhi",
      dst: "Howrah Junction",
      dep: "16:55",
      arr: "09:55",
      dur: "17h 00m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["New Delhi", "Kanpur Central", "Allahabad Junction", "Gaya Junction", "Howrah Junction"],
    },
    {
      number: "12951",
      name: "Mumbai Rajdhani Express",
      src: "New Delhi",
      dst: "Mumbai Central",
      dep: "16:25",
      arr: "08:35",
      dur: "16h 10m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["New Delhi", "Kota Junction", "Vadodara Junction", "Surat", "Mumbai Central"],
    },
    {
      number: "22691",
      name: "Rajdhani Express",
      src: "New Delhi",
      dst: "Bangalore City",
      dep: "20:30",
      arr: "05:15",
      dur: "32h 45m",
      days: ["Mon", "Wed", "Fri", "Sun"],
      stops: ["New Delhi", "Bhopal Junction", "Nagpur", "Secunderabad Junction", "Bangalore City"],
    },
    {
      number: "12621",
      name: "Tamil Nadu Express",
      src: "New Delhi",
      dst: "Chennai Central",
      dep: "22:30",
      arr: "07:10",
      dur: "32h 40m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["New Delhi", "Agra Cantt", "Bhopal Junction", "Nagpur", "Vijayawada Junction", "Chennai Central"],
    },
    {
      number: "12309",
      name: "Rajendra Nagar Patna Rajdhani",
      src: "New Delhi",
      dst: "Patna Junction",
      dep: "19:00",
      arr: "07:00",
      dur: "12h 00m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["New Delhi", "Kanpur Central", "Prayagraj Junction", "Patna Junction"],
    },
    {
      number: "12002",
      name: "New Delhi Bhopal Shatabdi",
      src: "New Delhi",
      dst: "Bhopal Junction",
      dep: "06:00",
      arr: "13:55",
      dur: "7h 55m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      stops: ["New Delhi", "Agra Cantt", "Gwalior", "Jhansi Junction", "Bhopal Junction"],
    },
    {
      number: "12627",
      name: "Karnataka Express",
      src: "New Delhi",
      dst: "Bangalore City",
      dep: "21:20",
      arr: "11:00",
      dur: "37h 40m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["New Delhi", "Agra Cantt", "Jhansi Junction", "Nagpur", "Hyderabad Deccan", "Bangalore City"],
    },
    {
      number: "11001",
      name: "Mumbai-Chennai Express",
      src: "Mumbai Central",
      dst: "Chennai Central",
      dep: "11:05",
      arr: "15:20",
      dur: "28h 15m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["Mumbai Central", "Pune Junction", "Sholapur", "Guntakal Junction", "Chennai Central"],
    },
    {
      number: "12123",
      name: "Deccan Queen",
      src: "Mumbai CST",
      dst: "Pune Junction",
      dep: "07:15",
      arr: "10:25",
      dur: "3h 10m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["Mumbai CST", "Dadar", "Karjat", "Lonavala", "Pune Junction"],
    },
    {
      number: "12217",
      name: "Kerala Express",
      src: "New Delhi",
      dst: "Thiruvananthapuram Central",
      dep: "11:35",
      arr: "18:30",
      dur: "54h 55m",
      days: ["Mon", "Wed", "Fri"],
      stops: ["New Delhi", "Agra Cantt", "Bhopal Junction", "Nagpur", "Hyderabad Deccan", "Ernakulam Junction", "Thiruvananthapuram Central"],
    },
    {
      number: "12259",
      name: "Sealdah Duronto Express",
      src: "New Delhi",
      dst: "Howrah Junction",
      dep: "08:05",
      arr: "04:45",
      dur: "20h 40m",
      days: ["Tue", "Thu", "Sun"],
      stops: ["New Delhi", "Kanpur Central", "Howrah Junction"],
    },
    {
      number: "12431",
      name: "Thiruvananthapuram Rajdhani",
      src: "Thiruvananthapuram Central",
      dst: "New Delhi",
      dep: "11:15",
      arr: "10:30",
      dur: "47h 15m",
      days: ["Mon", "Wed", "Fri"],
      stops: ["Thiruvananthapuram Central", "Ernakulam Junction", "Coimbatore Junction", "Hyderabad Deccan", "Nagpur", "Bhopal Junction", "New Delhi"],
    },
    {
      number: "12001",
      name: "Bhopal Shatabdi Express",
      src: "Bhopal Junction",
      dst: "New Delhi",
      dep: "14:40",
      arr: "22:25",
      dur: "7h 45m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      stops: ["Bhopal Junction", "Jhansi Junction", "Gwalior", "Agra Cantt", "New Delhi"],
    },
    {
      number: "12028",
      name: "Chennai Shatabdi Express",
      src: "Bangalore City",
      dst: "Chennai Central",
      dep: "06:00",
      arr: "11:00",
      dur: "5h 00m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["Bangalore City", "Katpadi Junction", "Chennai Central"],
    },
    {
      number: "12615",
      name: "Grand Trunk Express",
      src: "Chennai Central",
      dst: "New Delhi",
      dep: "19:00",
      arr: "05:45",
      dur: "34h 45m",
      days: ["Mon", "Wed", "Fri", "Sun"],
      stops: ["Chennai Central", "Vijayawada Junction", "Nagpur", "Bhopal Junction", "Agra Cantt", "New Delhi"],
    },
    {
      number: "12559",
      name: "Shiv Ganga Express",
      src: "New Delhi",
      dst: "Varanasi Junction",
      dep: "18:40",
      arr: "07:05",
      dur: "12h 25m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["New Delhi", "Kanpur Central", "Prayagraj Junction", "Varanasi Junction"],
    },
    {
      number: "12041",
      name: "Shatabdi Express",
      src: "New Delhi",
      dst: "Amritsar Junction",
      dep: "07:20",
      arr: "13:20",
      dur: "6h 00m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["New Delhi", "Ambala Cantt Junction", "Ludhiana Junction", "Jalandhar City", "Amritsar Junction"],
    },
    {
      number: "12229",
      name: "Lucknow Mail",
      src: "New Delhi",
      dst: "Lucknow",
      dep: "22:10",
      arr: "05:00",
      dur: "6h 50m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["New Delhi", "Ghaziabad", "Kanpur Central", "Lucknow"],
    },
    {
      number: "12909",
      name: "Garib Rath Express",
      src: "Howrah Junction",
      dst: "Mumbai CST",
      dep: "14:05",
      arr: "15:00",
      dur: "49h 55m",
      days: ["Tue", "Fri"],
      stops: ["Howrah Junction", "Jharsuguda Junction", "Nagpur", "Manmad Junction", "Mumbai CST"],
    },
    {
      number: "12953",
      name: "August Kranti Rajdhani",
      src: "Mumbai Central",
      dst: "New Delhi",
      dep: "17:40",
      arr: "10:55",
      dur: "17h 15m",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      stops: ["Mumbai Central", "Surat", "Vadodara Junction", "Kota Junction", "New Delhi"],
    },
  ];

  const coachConfig = [
    { type: "GEN", seats: 200, tatkal: 0, price: 0 },
    { type: "SL", seats: 72, tatkal: 10, price: 1 },
    { type: "3AC", seats: 64, tatkal: 10, price: 2.5 },
    { type: "2AC", seats: 48, tatkal: 8, price: 4 },
    { type: "1AC", seats: 24, tatkal: 4, price: 6.5 },
  ];

  const baseRatePerKm = 1.2;

  const insertTrain = db.prepare(`
    INSERT OR IGNORE INTO trains (train_number, train_name, source, destination, departure_time, arrival_time, duration, days_of_week)
    VALUES (@number, @name, @src, @dst, @dep, @arr, @dur, @days)
  `);
  const insertStop = db.prepare(`
    INSERT INTO train_stops (train_id, station, sequence) VALUES (?, ?, ?)
  `);
  const insertCoach = db.prepare(`
    INSERT INTO coaches (train_id, coach_type, total_seats, tatkal_seats, base_price)
    VALUES (?, ?, ?, ?, ?)
  `);
  const getTrain = db.prepare("SELECT id FROM trains WHERE train_number = ?");

  const seedAll = db.transaction(() => {
    for (const t of trainsData) {
      insertTrain.run({
        number: t.number,
        name: t.name,
        src: t.src,
        dst: t.dst,
        dep: t.dep,
        arr: t.arr,
        dur: t.dur,
        days: JSON.stringify(t.days),
      });
      const row = getTrain.get(t.number) as { id: number };
      for (let i = 0; i < t.stops.length; i++) {
        insertStop.run(row.id, t.stops[i], i + 1);
      }
      // Parse duration to estimate distance
      const durationMatch = t.dur.match(/(\d+)h\s*(\d+)m/);
      const hours = durationMatch ? parseInt(durationMatch[1]) : 5;
      const estimatedKm = hours * 80;

      for (const c of coachConfig) {
        if (c.type === "GEN") {
          insertCoach.run(row.id, c.type, c.seats, c.tatkal, 100);
        } else {
          const price = Math.round(estimatedKm * baseRatePerKm * c.price);
          insertCoach.run(row.id, c.type, c.seats, c.tatkal, price);
        }
      }
    }
    db.prepare("INSERT OR REPLACE INTO seed_done (id, done) VALUES (1, 1)").run();
  });

  seedAll();
}

export function ensureAvailability(coachId: number, date: string) {
  const db = getDb();
  db.prepare(`
    INSERT OR IGNORE INTO seat_availability (coach_id, journey_date, confirmed_booked, waitlist_count, tatkal_booked)
    VALUES (?, ?, 0, 0, 0)
  `).run(coachId, date);
}
