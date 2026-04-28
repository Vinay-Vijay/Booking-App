"use client";
import { useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import styles from "./page.module.css";

const COACH_LABELS: Record<string, string> = {
  GEN: "General", SL: "Sleeper", "3AC": "Third AC", "2AC": "Second AC", "1AC": "First AC",
};
const TICKET_LABELS: Record<string, string> = {
  CONFIRMED: "Confirmed", WAITLIST: "Waitlisted", TATKAL: "Tatkal",
};
const TICKET_COLORS: Record<string, string> = {
  CONFIRMED: "badge-confirmed", WAITLIST: "badge-waitlist", TATKAL: "badge-tatkal",
};

function SeatSelectContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const coachId = searchParams.get("coachId") || "";
  const coachType = searchParams.get("coachType") || "";
  const ticketType = searchParams.get("ticketType") as "CONFIRMED" | "WAITLIST" | "TATKAL" || "CONFIRMED";
  const price = Number(searchParams.get("price") || 0);
  const date = searchParams.get("date") || "";

  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const res = await fetch("/api/bookings/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coachId: Number(coachId), journeyDate: date,
          passengerName: name, passengerAge: Number(age),
          passengerGender: gender, ticketType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const params = new URLSearchParams({
        bookingId: String(data.booking.bookingId),
        pnr: data.booking.pnr,
        seat: data.booking.seatNumber,
        type: data.booking.ticketType,
        amount: String(data.booking.amount),
        coachType, date,
        passengerName: name,
      });
      router.push(`/payment?${params.toString()}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setLoading(false);
    }
  }

  const isTatkal = ticketType === "TATKAL";

  return (
    <div className="page gradient-bg">
      <Navbar />

      <div className="container section">
        <div className={styles.pageGrid}>
          {/* Form */}
          <div className={styles.formSection}>
            <div className={styles.pageHeader}>
              <button onClick={() => router.back()} className={styles.backLink}>← Back to results</button>
              <h1 className={styles.pageTitle}>Passenger Details</h1>
              <p className={styles.pageSub}>Enter details for the traveller</p>
            </div>

            {error && <div className="alert alert-error animate-in">⚠️ {error}</div>}
            {isTatkal && (
              <div className="alert alert-warning animate-in">
                ⚡ Tatkal booking — Available 10:00–10:30 AM IST only. 30% surcharge applied.
              </div>
            )}

            <form onSubmit={handleSubmit} className={styles.form}>
              <div className="form-group">
                <label className="form-label">Passenger Full Name</label>
                <input
                  id="passenger-name"
                  className="form-input"
                  type="text"
                  placeholder="As on ID proof"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className={styles.row2}>
                <div className="form-group">
                  <label className="form-label">Age</label>
                  <input
                    id="passenger-age"
                    className="form-input"
                    type="number"
                    placeholder="Age"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    min={1} max={120}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Gender</label>
                  <select
                    id="passenger-gender"
                    className="form-input"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    required
                  >
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <button id="proceed-payment-btn" type="submit" className="btn btn-primary btn-full btn-lg" disabled={loading}>
                {loading ? <><span className="spinner" /> Processing...</> : "Proceed to Payment →"}
              </button>
            </form>
          </div>

          {/* Booking Summary */}
          <div className={styles.summaryCard}>
            <h3 className={styles.summaryTitle}>Booking Summary</h3>
            <div className={styles.summaryRows}>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>Class</span>
                <span className={styles.summaryVal}>{coachType} — {COACH_LABELS[coachType]}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>Journey Date</span>
                <span className={styles.summaryVal}>{date ? new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "—"}</span>
              </div>
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>Ticket Type</span>
                <span className={`badge ${TICKET_COLORS[ticketType]}`}>{TICKET_LABELS[ticketType]}</span>
              </div>
              <div className={styles.dividerLine} />
              <div className={styles.summaryRow}>
                <span className={styles.summaryKey}>Base Fare</span>
                <span className={styles.summaryVal}>₹{price.toLocaleString("en-IN")}</span>
              </div>
              {isTatkal && (
                <div className={styles.summaryRow}>
                  <span className={styles.summaryKey}>Tatkal Surcharge</span>
                  <span className={styles.tatkalSurcharge}>+30%</span>
                </div>
              )}
              <div className={`${styles.summaryRow} ${styles.totalRow}`}>
                <span className={styles.totalKey}>Total Amount</span>
                <span className={styles.totalVal}>₹{price.toLocaleString("en-IN")}</span>
              </div>
            </div>

            <div className={styles.infoBox}>
              <p>🔒 Seat held for <strong>10 minutes</strong> after proceeding to payment.</p>
              {ticketType === "WAITLIST" && (
                <p>📋 Waitlisted tickets auto-confirm if a confirmed passenger cancels.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SeatSelectPage() {
  return (
    <Suspense fallback={<div className="page gradient-bg" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><span className="spinner" /></div>}>
      <SeatSelectContent />
    </Suspense>
  );
}
