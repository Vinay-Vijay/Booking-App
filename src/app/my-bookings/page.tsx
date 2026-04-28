"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import styles from "./page.module.css";

interface Booking {
  id: number; pnr: string; passenger_name: string; passenger_age: number;
  passenger_gender: string; seat_number: string; ticket_type: string;
  status: string; journey_date: string; amount_paid: number;
  booked_at: string; waitlist_position: number | null;
  coach_type: string; train_number: string; train_name: string;
  departure_time: string; arrival_time: string; source: string; destination: string;
}

const BADGE: Record<string, string> = {
  CONFIRMED: "badge-confirmed", WAITLIST: "badge-waitlist",
  TATKAL: "badge-tatkal", CANCELLED: "badge-cancelled",
};
const COACH_LABELS: Record<string, string> = {
  GEN: "General", SL: "Sleeper", "3AC": "Third AC", "2AC": "Second AC", "1AC": "First AC",
};

export default function MyBookingsPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "CANCELLED">("ALL");

  async function fetchBookings() {
    setLoading(true);
    try {
      const res = await fetch("/api/bookings/my-bookings");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setBookings(data.bookings);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load bookings");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchBookings(); }, []);

  async function handleCancel(id: number) {
    if (!confirm("Are you sure you want to cancel this ticket?")) return;
    setCancellingId(id);
    try {
      const res = await fetch(`/api/bookings/cancel/${id}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await fetchBookings();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Cancellation failed");
    } finally {
      setCancellingId(null);
    }
  }

  const filteredBookings = bookings.filter((b) => {
    if (filter === "ACTIVE") return b.status === "ACTIVE";
    if (filter === "CANCELLED") return b.status === "CANCELLED";
    return true;
  });

  const upcoming = bookings.filter(b => b.status === "ACTIVE" && new Date(b.journey_date) >= new Date()).length;
  const cancelled = bookings.filter(b => b.status === "CANCELLED").length;
  const totalSpent = bookings.filter(b => b.status === "ACTIVE").reduce((s, b) => s + b.amount_paid, 0);

  return (
    <div className="page gradient-bg">
      <Navbar activePage="my-bookings" />

      <div className="container section">
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>My Bookings</h1>
          <p className={styles.pageSub}>Manage all your train tickets in one place</p>
        </div>

        {/* Stats */}
        <div className={styles.statsRow}>
          {[
            { label: "Upcoming", value: upcoming, color: "var(--success)" },
            { label: "Cancelled", value: cancelled, color: "var(--danger)" },
            { label: "Total Spent", value: `₹${totalSpent.toLocaleString("en-IN")}`, color: "var(--accent-primary)" },
          ].map(s => (
            <div key={s.label} className={styles.statCard}>
              <span className={styles.statValue} style={{ color: s.color }}>{s.value}</span>
              <span className={styles.statLabel}>{s.label}</span>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className={styles.filterRow}>
          {(["ALL", "ACTIVE", "CANCELLED"] as const).map(f => (
            <button
              key={f}
              className={`${styles.filterBtn} ${filter === f ? styles.filterActive : ""}`}
              onClick={() => setFilter(f)}
            >
              {f === "ALL" ? "All Bookings" : f === "ACTIVE" ? "Active" : "Cancelled"}
            </button>
          ))}
        </div>

        {loading && (
          <div style={{ display: "flex", justifyContent: "center", padding: "60px 0" }}>
            <span className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}

        {!loading && filteredBookings.length === 0 && (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>🎫</div>
            <h2>No bookings found</h2>
            <p>You haven&apos;t made any bookings yet.</p>
            <a href="/dashboard" className="btn btn-primary" style={{ marginTop: 16 }}>Search Trains</a>
          </div>
        )}

        <div className={styles.bookingsList}>
          {filteredBookings.map((b, idx) => (
            <div key={b.id} className={`${styles.bookingCard} animate-in ${b.status === "CANCELLED" ? styles.cancelled : ""}`} style={{ animationDelay: `${idx * 0.05}s` }}>
              {/* Train header */}
              <div className={styles.bookingHeader}>
                <div className={styles.trainInfo}>
                  <span className={styles.trainNum}>{b.train_number}</span>
                  <h3 className={styles.trainName}>{b.train_name}</h3>
                  <div className={styles.trainRoute}>
                    <span>{b.departure_time}</span>
                    <span className={styles.routeArrow}>→</span>
                    <span>{b.arrival_time}</span>
                    <span className={styles.routeSep}>·</span>
                    <span className={styles.routeDate}>
                      {new Date(b.journey_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </div>
                </div>
                <div className={styles.bookingBadges}>
                  <span className={`badge ${BADGE[b.ticket_type] || "badge-general"}`}>{b.ticket_type}</span>
                  <span className={`badge ${b.status === "ACTIVE" ? "badge-confirmed" : "badge-cancelled"}`}>{b.status}</span>
                </div>
              </div>

              {/* Booking details */}
              <div className={styles.bookingDetails}>
                <div className={styles.detailGrid}>
                  <div className={styles.detail}>
                    <span className={styles.detailKey}>PNR</span>
                    <span className={styles.detailPnr}>{b.pnr}</span>
                  </div>
                  <div className={styles.detail}>
                    <span className={styles.detailKey}>Passenger</span>
                    <span className={styles.detailVal}>{b.passenger_name}, {b.passenger_age} ({b.passenger_gender})</span>
                  </div>
                  <div className={styles.detail}>
                    <span className={styles.detailKey}>Seat</span>
                    <span className={styles.detailVal}>{b.seat_number}</span>
                  </div>
                  <div className={styles.detail}>
                    <span className={styles.detailKey}>Class</span>
                    <span className={styles.detailVal}>{b.coach_type} — {COACH_LABELS[b.coach_type]}</span>
                  </div>
                  <div className={styles.detail}>
                    <span className={styles.detailKey}>Amount Paid</span>
                    <span className={styles.detailAmount}>₹{b.amount_paid.toLocaleString("en-IN")}</span>
                  </div>
                  <div className={styles.detail}>
                    <span className={styles.detailKey}>Booked On</span>
                    <span className={styles.detailVal}>{new Date(b.booked_at).toLocaleDateString("en-IN")}</span>
                  </div>
                </div>

                {b.ticket_type === "WAITLIST" && b.status === "ACTIVE" && (
                  <div className="alert alert-warning" style={{ marginTop: 12 }}>
                    📋 Waitlist Position: <strong>WL-{b.waitlist_position}</strong> — Will auto-confirm if a confirmed passenger cancels.
                  </div>
                )}
              </div>

              {/* Actions */}
              {b.status === "ACTIVE" && (
                <div className={styles.bookingActions}>
                  <button
                    id={`cancel-btn-${b.id}`}
                    className="btn btn-danger btn-sm"
                    onClick={() => handleCancel(b.id)}
                    disabled={cancellingId === b.id}
                  >
                    {cancellingId === b.id ? <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Cancelling...</> : "Cancel Ticket"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
