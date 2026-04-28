"use client";
import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import styles from "./page.module.css";

const COACH_LABELS: Record<string, string> = {
  GEN: "General", SL: "Sleeper", "3AC": "Third AC", "2AC": "Second AC", "1AC": "First AC",
};

function PaymentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const bookingId = searchParams.get("bookingId") || "";
  const pnr = searchParams.get("pnr") || "";
  const seat = searchParams.get("seat") || "";
  const type = searchParams.get("type") || "";
  const amount = Number(searchParams.get("amount") || 0);
  const coachType = searchParams.get("coachType") || "";
  const date = searchParams.get("date") || "";
  const passengerName = searchParams.get("passengerName") || "";

  const [timeLeft, setTimeLeft] = useState(600);
  const [step, setStep] = useState<"form" | "processing" | "success" | "failed">("form");
  const [cardNum, setCardNum] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [upiId, setUpiId] = useState("");
  const [payMethod, setPayMethod] = useState<"card" | "upi" | "netbanking">("card");
  const [error, setError] = useState("");

  const handleExpiry = useCallback(() => { router.push("/dashboard"); }, [router]);

  useEffect(() => {
    if (step !== "form") return;
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) { clearInterval(interval); handleExpiry(); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [step, handleExpiry]);

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const timerPct = (timeLeft / 600) * 100;

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setStep("processing");
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const res = await fetch("/api/bookings/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: Number(bookingId) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStep("success");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Payment failed");
      setStep("failed");
    }
  }

  const formatCardNum = (v: string) => v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
  const formatExpiryFn = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 4);
    return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  };

  if (step === "success") {
    return (
      <div className="page gradient-bg" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
        <div className={styles.successCard}>
          <div className={styles.successIcon}>✅</div>
          <h1 className={styles.successTitle}>Booking Confirmed!</h1>
          <p className={styles.successSub}>Your ticket has been booked successfully.</p>
          <div className={styles.ticketCard}>
            <div className={styles.ticketHeader}>
              <span className={styles.ticketLogo}>🚆 RailBook</span>
              <span className={`badge ${type === "TATKAL" ? "badge-tatkal" : type === "WAITLIST" ? "badge-waitlist" : "badge-confirmed"}`}>{type}</span>
            </div>
            <div className={styles.ticketBody}>
              {[
                { k: "PNR", v: pnr, highlight: true },
                { k: "Passenger", v: passengerName },
                { k: "Seat", v: seat },
                { k: "Class", v: `${coachType} — ${COACH_LABELS[coachType]}` },
                { k: "Journey Date", v: new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) },
              ].map(({ k, v, highlight }) => (
                <div key={k} className={styles.ticketRow}>
                  <span className={styles.ticketKey}>{k}</span>
                  <span className={highlight ? styles.ticketPnr : styles.ticketVal}>{v}</span>
                </div>
              ))}
              <div className={`${styles.ticketRow} ${styles.amountRow}`}>
                <span className={styles.ticketKey}>Amount Paid</span>
                <span className={styles.amountVal}>₹{amount.toLocaleString("en-IN")}</span>
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
            <a href="/my-bookings" className="btn btn-primary">View My Bookings</a>
            <a href="/dashboard" className="btn btn-outline">Book Another</a>
          </div>
        </div>
      </div>
    );
  }

  if (step === "failed") {
    return (
      <div className="page gradient-bg" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
        <div className={styles.successCard}>
          <div className={styles.successIcon}>❌</div>
          <h2 style={{ color: "var(--danger)" }}>Payment Failed</h2>
          <p style={{ color: "var(--text-secondary)" }}>{error}</p>
          <a href="/dashboard" className="btn btn-primary" style={{ marginTop: 16 }}>Back to Search</a>
        </div>
      </div>
    );
  }

  return (
    <div className="page gradient-bg">
      <Navbar />
      <div className={styles.timerBanner}>
        <span>⏱ Seat held for</span>
        <span className={`${styles.timerCount} ${timeLeft < 120 ? styles.timerUrgent : ""}`}>{formatTime(timeLeft)}</span>
      </div>
      <div className={styles.timerBar}>
        <div className={styles.timerFill} style={{ width: `${timerPct}%`, background: timeLeft < 120 ? "var(--danger)" : "linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))" }} />
      </div>

      <div className="container section">
        <div className={styles.payGrid}>
          <div className={styles.paySection}>
            <h1 className={styles.payTitle}>Complete Payment</h1>
            <p className={styles.paySub}>Your seat is reserved. Complete payment before time runs out.</p>
            <div className={styles.methodTabs}>
              {(["card", "upi", "netbanking"] as const).map((m) => (
                <button key={m} className={`${styles.methodTab} ${payMethod === m ? styles.methodActive : ""}`} onClick={() => setPayMethod(m)}>
                  {m === "card" ? "💳 Card" : m === "upi" ? "📱 UPI" : "🏦 Net Banking"}
                </button>
              ))}
            </div>

            <form onSubmit={handlePay} className={styles.payForm}>
              {payMethod === "card" && (
                <>
                  <div className="form-group">
                    <label className="form-label">Card Number</label>
                    <input id="card-number" className="form-input" placeholder="1234 5678 9012 3456" value={cardNum} onChange={(e) => setCardNum(formatCardNum(e.target.value))} required maxLength={19} />
                  </div>
                  <div className={styles.cardRow}>
                    <div className="form-group">
                      <label className="form-label">Expiry</label>
                      <input id="card-expiry" className="form-input" placeholder="MM/YY" value={expiry} onChange={(e) => setExpiry(formatExpiryFn(e.target.value))} required maxLength={5} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">CVV</label>
                      <input id="card-cvv" className="form-input" placeholder="•••" type="password" value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 3))} required maxLength={3} />
                    </div>
                  </div>
                </>
              )}
              {payMethod === "upi" && (
                <div className="form-group">
                  <label className="form-label">UPI ID</label>
                  <input id="upi-id" className="form-input" placeholder="yourname@upi" value={upiId} onChange={(e) => setUpiId(e.target.value)} required />
                </div>
              )}
              {payMethod === "netbanking" && (
                <div className="form-group">
                  <label className="form-label">Select Bank</label>
                  <select id="bank-select" className="form-input" required>
                    <option value="">Select your bank</option>
                    {["State Bank of India","HDFC Bank","ICICI Bank","Axis Bank","Kotak Mahindra Bank","Punjab National Bank"].map(b => <option key={b}>{b}</option>)}
                  </select>
                </div>
              )}
              <div className={styles.secureNote}>🔒 256-bit SSL encrypted · Powered by RailBook Pay</div>
              <button id="pay-now-btn" type="submit" className={`btn btn-primary btn-full btn-lg ${styles.payBtn}`} disabled={step === "processing"}>
                {step === "processing" ? <><span className="spinner" /> Processing Payment...</> : `Pay ₹${amount.toLocaleString("en-IN")} Now`}
              </button>
            </form>
          </div>

          <div className={styles.orderCard}>
            <h3 className={styles.orderTitle}>Order Summary</h3>
            <div className={styles.orderRows}>
              {[
                { k: "PNR", v: pnr, pnr: true },
                { k: "Passenger", v: passengerName || "—" },
                { k: "Seat", v: seat },
                { k: "Class", v: `${coachType} — ${COACH_LABELS[coachType]}` },
                { k: "Date", v: date ? new Date(date).toLocaleDateString("en-IN") : "—" },
              ].map(({ k, v, pnr: isPnr }) => (
                <div key={k} className={styles.orderRow}>
                  <span className={styles.orderKey}>{k}</span>
                  <span className={isPnr ? styles.orderPnr : styles.orderVal}>{v}</span>
                </div>
              ))}
              <div className={styles.orderRow}>
                <span className={styles.orderKey}>Type</span>
                <span className={`badge ${type === "TATKAL" ? "badge-tatkal" : type === "WAITLIST" ? "badge-waitlist" : "badge-confirmed"}`}>{type}</span>
              </div>
              <div className={styles.orderDivider} />
              <div className={`${styles.orderRow} ${styles.orderTotal}`}>
                <span>Total</span>
                <span className={styles.orderAmount}>₹{amount.toLocaleString("en-IN")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<div className="page gradient-bg" style={{ display:"flex",alignItems:"center",justifyContent:"center" }}><span className="spinner" /></div>}>
      <PaymentContent />
    </Suspense>
  );
}
