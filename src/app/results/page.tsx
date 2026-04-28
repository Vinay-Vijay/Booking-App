"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import styles from "./page.module.css";

interface CoachInfo {
  id: number; type: string; available: number; waitlist: number;
  tatkalAvailable: number; price: number;
}
interface Train {
  id: number; train_number: string; train_name: string;
  source: string; destination: string; departure_time: string;
  arrival_time: string; duration: string; days_of_week: string[];
  coaches: CoachInfo[];
}

const COACH_LABELS: Record<string, string> = {
  GEN: "General", SL: "Sleeper", "3AC": "Third AC", "2AC": "Second AC", "1AC": "First AC",
};
const COACH_ICONS: Record<string, string> = {
  GEN: "🪑", SL: "🛏️", "3AC": "❄️", "2AC": "🌡️", "1AC": "👑",
};

function ResultsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const date = searchParams.get("date") || "";

  const [trains, setTrains] = useState<Train[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedTrain, setExpandedTrain] = useState<number | null>(null);

  useEffect(() => {
    if (!from || !to || !date) return;
    setLoading(true);
    fetch(`/api/trains/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${date}`)
      .then(r => r.json())
      .then(data => {
        if (data.error) throw new Error(data.error);
        setTrains(data.trains);
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [from, to, date]);

  function handleBook(trainId: number, coachId: number, coachType: string, ticketType: "CONFIRMED" | "WAITLIST" | "TATKAL", price: number) {
    const params = new URLSearchParams({
      trainId: String(trainId), coachId: String(coachId),
      coachType, ticketType, price: String(price), date,
    });
    router.push(`/seat-select?${params.toString()}`);
  }

  function getAvailabilityStatus(coach: CoachInfo, ticketType: "CONFIRMED" | "WAITLIST" | "TATKAL") {
    if (ticketType === "TATKAL") {
      if (coach.tatkalAvailable > 0) return { label: `${coach.tatkalAvailable} Tatkal`, cls: "badge-tatkal" };
      return { label: "Tatkal Sold Out", cls: "badge-cancelled" };
    }
    if (coach.available > 0) return { label: `${coach.available} Avail`, cls: "badge-confirmed" };
    if (coach.waitlist >= 0) return { label: `WL ${coach.waitlist + 1}`, cls: "badge-waitlist" };
    return { label: "Unavailable", cls: "badge-cancelled" };
  }

  const formatDate = (d: string) => {
    if (!d) return "";
    return new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  };

  return (
    <div className="page gradient-bg">
      <Navbar />

      <div className="container section">
        {/* Search Summary */}
        <div className={styles.searchSummary}>
          <div className={styles.routeDisplay}>
            <span className={styles.routeStation}>{from}</span>
            <span className={styles.routeArrow}>→</span>
            <span className={styles.routeStation}>{to}</span>
          </div>
          <span className={styles.routeDate}>{formatDate(date)}</span>
          <a href="/dashboard" className={`btn btn-outline btn-sm ${styles.modifyBtn}`}>Modify Search</a>
        </div>

        {/* Results */}
        {loading && (
          <div className={styles.loadingState}>
            <span className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
            <p>Searching trains...</p>
          </div>
        )}
        {error && <div className="alert alert-error animate-in">⚠️ {error}</div>}

        {!loading && !error && trains.length === 0 && (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>🚫</div>
            <h2>No trains found</h2>
            <p>No trains run between <strong>{from}</strong> and <strong>{to}</strong> on this date.</p>
            <a href="/dashboard" className="btn btn-primary" style={{ marginTop: 16 }}>Search Again</a>
          </div>
        )}

        {!loading && trains.length > 0 && (
          <div className={styles.trainsList}>
            <p className={styles.resultsCount}>{trains.length} train{trains.length !== 1 ? "s" : ""} found</p>
            {trains.map((train, idx) => (
              <div key={train.id} className={`${styles.trainCard} animate-in`} style={{ animationDelay: `${idx * 0.06}s` }}>
                {/* Train header */}
                <div className={styles.trainHeader}>
                  <div className={styles.trainInfo}>
                    <span className={styles.trainNumber}>{train.train_number}</span>
                    <h3 className={styles.trainName}>{train.train_name}</h3>
                    <div className={styles.trainDays}>
                      {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d => (
                        <span key={d} className={`${styles.dayChip} ${train.days_of_week.includes(d) ? styles.dayActive : ""}`}>{d}</span>
                      ))}
                    </div>
                  </div>
                  <div className={styles.trainTiming}>
                    <div className={styles.timingBlock}>
                      <span className={styles.time}>{train.departure_time}</span>
                      <span className={styles.station}>{train.source}</span>
                    </div>
                    <div className={styles.timingCenter}>
                      <span className={styles.duration}>{train.duration}</span>
                      <div className={styles.timingLine} />
                    </div>
                    <div className={styles.timingBlock}>
                      <span className={styles.time}>{train.arrival_time}</span>
                      <span className={styles.station}>{train.destination}</span>
                    </div>
                  </div>
                </div>

                {/* Coach grid */}
                <div className={styles.coachGrid}>
                  {train.coaches.map((coach) => {
                    const status = getAvailabilityStatus(coach, coach.available > 0 ? "CONFIRMED" : "WAITLIST");
                    return (
                      <div key={coach.id} className={styles.coachCard}>
                        <div className={styles.coachHeader}>
                          <span className={styles.coachIcon}>{COACH_ICONS[coach.type]}</span>
                          <div>
                            <div className={styles.coachType}>{coach.type}</div>
                            <div className={styles.coachLabel}>{COACH_LABELS[coach.type]}</div>
                          </div>
                        </div>
                        <div className={styles.coachPrice}>
                          {coach.type === "GEN" ? "Free" : `₹${coach.price.toLocaleString("en-IN")}`}
                        </div>
                        <span className={`badge ${status.cls}`}>{status.label}</span>
                        <div className={styles.coachActions}>
                          {coach.type !== "GEN" && (
                            <button
                              className={`btn btn-sm ${coach.available > 0 ? "btn-primary" : "btn-outline"}`}
                              onClick={() => handleBook(
                                train.id, coach.id, coach.type,
                                coach.available > 0 ? "CONFIRMED" : "WAITLIST",
                                coach.price
                              )}
                            >
                              {coach.available > 0 ? "Book" : "Waitlist"}
                            </button>
                          )}
                          {coach.type === "GEN" && (
                            <button
                              className="btn btn-sm btn-primary"
                              onClick={() => handleBook(train.id, coach.id, coach.type, "CONFIRMED", 0)}
                            >
                              Book
                            </button>
                          )}
                          {coach.tatkalAvailable > 0 && coach.type !== "GEN" && (
                            <button
                              className="btn btn-sm"
                              style={{ background: "var(--purple-bg)", color: "var(--purple)", border: "1px solid rgba(168,85,247,0.3)" }}
                              onClick={() => handleBook(train.id, coach.id, coach.type, "TATKAL", Math.round(coach.price * 1.3))}
                            >
                              ⚡ Tatkal
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Expand stops */}
                <button
                  className={styles.stopsToggle}
                  onClick={() => setExpandedTrain(expandedTrain === train.id ? null : train.id)}
                >
                  {expandedTrain === train.id ? "▲ Hide stops" : "▼ View stops"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={<div className="page gradient-bg" style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-secondary)" }}><span className="spinner" /></div>}>
      <ResultsContent />
    </Suspense>
  );
}
