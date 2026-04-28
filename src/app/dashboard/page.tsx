"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import styles from "./page.module.css";

const POPULAR_STATIONS = [
  "New Delhi", "Mumbai Central", "Mumbai CST", "Chennai Central",
  "Howrah Junction", "Bangalore City", "Hyderabad Deccan", "Pune Junction",
  "Patna Junction", "Varanasi Junction", "Lucknow", "Amritsar Junction",
  "Bhopal Junction", "Nagpur", "Kota Junction", "Agra Cantt", "Gwalior",
  "Kanpur Central", "Prayagraj Junction", "Thiruvananthapuram Central",
];

export default function DashboardPage() {
  const router = useRouter();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [userName, setUserName] = useState("");

  const today = new Date().toISOString().split("T")[0];
  const maxDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  useEffect(() => {
    setDate(today);
    // Get name from cookie indirectly via a small profile endpoint could be added,
    // for now read from session storage if set, or show generic greeting
    const n = sessionStorage.getItem("railbook_name");
    if (n) setUserName(n);
  }, [today]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    sessionStorage.clear();
    router.push("/");
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!from || !to || !date) { setError("Please fill all fields"); return; }
    if (from.toLowerCase() === to.toLowerCase()) { setError("Origin and destination cannot be the same"); return; }
    const params = new URLSearchParams({ from, to, date });
    router.push(`/results?${params.toString()}`);
  }

  function swap() {
    setFrom(to);
    setTo(from);
  }

  const quickRoutes = [
    { from: "New Delhi", to: "Mumbai Central" },
    { from: "New Delhi", to: "Howrah Junction" },
    { from: "Mumbai Central", to: "Chennai Central" },
    { from: "New Delhi", to: "Bangalore City" },
    { from: "New Delhi", to: "Patna Junction" },
    { from: "Bangalore City", to: "Chennai Central" },
  ];

  return (
    <div className="page gradient-bg">
      <Navbar activePage="dashboard" />

      <div className="container section">
        {/* Search Hero */}
        <div className={styles.searchHero}>
          <div className={styles.searchHeroText}>
            <h1 className={styles.searchTitle}>Where are you <span className={styles.accent}>travelling?</span></h1>
            <p className={styles.searchSub}>Search across 500+ routes and book your perfect seat.</p>
          </div>

          <div className={styles.searchCard}>
            {error && <div className="alert alert-error animate-in">⚠️ {error}</div>}
            <form onSubmit={handleSearch} className={styles.searchForm}>
              <div className={styles.stationRow}>
                <div className={`form-group ${styles.stationGroup}`}>
                  <label className="form-label">From</label>
                  <input
                    id="from-station"
                    list="stations-from"
                    className="form-input"
                    placeholder="Origin station"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                    required
                  />
                  <datalist id="stations-from">
                    {POPULAR_STATIONS.map((s) => <option key={s} value={s} />)}
                  </datalist>
                </div>

                <button type="button" className={styles.swapBtn} onClick={swap} title="Swap stations">
                  ⇄
                </button>

                <div className={`form-group ${styles.stationGroup}`}>
                  <label className="form-label">To</label>
                  <input
                    id="to-station"
                    list="stations-to"
                    className="form-input"
                    placeholder="Destination station"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    required
                  />
                  <datalist id="stations-to">
                    {POPULAR_STATIONS.map((s) => <option key={s} value={s} />)}
                  </datalist>
                </div>

                <div className={`form-group ${styles.dateGroup}`}>
                  <label className="form-label">Date of Journey</label>
                  <input
                    id="journey-date"
                    type="date"
                    className="form-input"
                    value={date}
                    min={today}
                    max={maxDate}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button id="search-trains-btn" type="submit" className={`btn btn-primary ${styles.searchBtn}`} disabled={loading}>
                {loading ? <><span className="spinner" /> Searching...</> : "🔍 Search Trains"}
              </button>
            </form>
          </div>
        </div>

        {/* Quick Routes */}
        <div className={styles.quickSection}>
          <h2 className={styles.sectionTitle}>Popular Routes</h2>
          <div className={styles.quickGrid}>
            {quickRoutes.map((r, i) => (
              <button
                key={i}
                className={styles.quickCard}
                onClick={() => { setFrom(r.from); setTo(r.to); }}
              >
                <div className={styles.quickRoute}>
                  <span className={styles.quickStation}>{r.from}</span>
                  <span className={styles.quickArrow}>→</span>
                  <span className={styles.quickStation}>{r.to}</span>
                </div>
                <span className={styles.quickTag}>Daily</span>
              </button>
            ))}
          </div>
        </div>

        {/* Info Cards */}
        <div className={styles.infoGrid}>
          {[
            { icon: "✅", title: "Instant Confirmation", desc: "Get your PNR immediately upon payment" },
            { icon: "📋", title: "Waitlist Tracking", desc: "Auto-upgrade when confirmed seats open up" },
            { icon: "⚡", title: "Tatkal Booking", desc: "Available 10:00–10:30 AM for next-day travel" },
            { icon: "❌", title: "Easy Cancellation", desc: "Cancel anytime and get automatic refund processing" },
          ].map((c) => (
            <div key={c.title} className={`card ${styles.infoCard}`}>
              <span className={styles.infoIcon}>{c.icon}</span>
              <h3 className={styles.infoTitle}>{c.title}</h3>
              <p className={styles.infoDesc}>{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
