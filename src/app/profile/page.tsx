"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import styles from "./page.module.css";

interface UserProfile {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

interface BookingStat {
  total: number;
  confirmed: number;
  waitlisted: number;
  tatkal: number;
  cancelled: number;
  totalSpent: number;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<BookingStat | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/bookings/my-bookings").then((r) => r.json()),
    ]).then(([userData, bookingsData]) => {
      if (userData.user) setProfile(userData.user);
      if (bookingsData.bookings) {
        const b = bookingsData.bookings as Array<{
          ticket_type: string; status: string; amount_paid: number;
        }>;
        setStats({
          total: b.length,
          confirmed: b.filter((x) => x.ticket_type === "CONFIRMED" && x.status === "ACTIVE").length,
          waitlisted: b.filter((x) => x.ticket_type === "WAITLIST" && x.status === "ACTIVE").length,
          tatkal: b.filter((x) => x.ticket_type === "TATKAL" && x.status === "ACTIVE").length,
          cancelled: b.filter((x) => x.status === "CANCELLED").length,
          totalSpent: b.filter((x) => x.status === "ACTIVE").reduce((s, x) => s + x.amount_paid, 0),
        });
      }
    }).catch(() => {
      router.push("/");
    }).finally(() => setLoading(false));
  }, [router]);

  const joinedDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : "—";

  const initial = profile?.name?.[0]?.toUpperCase() ?? "U";

  return (
    <div className="page gradient-bg">
      <Navbar activePage="profile" />

      <div className="container section">
        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "80px 0" }}>
            <span className="spinner" style={{ width: 36, height: 36, borderWidth: 3 }} />
          </div>
        ) : (
          <div className={styles.profileLayout}>
            {/* Left — Profile Card */}
            <div className={styles.profileCard}>
              <div className={styles.avatarLarge}>{initial}</div>
              <h1 className={styles.profileName}>{profile?.name}</h1>
              <p className={styles.profileEmail}>{profile?.email}</p>
              <div className={styles.profileMeta}>
                <span className={styles.metaItem}>
                  <span className={styles.metaIcon}>📅</span>
                  Member since {joinedDate}
                </span>
                <span className={styles.metaItem}>
                  <span className={styles.metaIcon}>#️⃣</span>
                  ID: {profile?.id}
                </span>
              </div>
            </div>

            {/* Right — Stats */}
            <div className={styles.statsSection}>
              <h2 className={styles.sectionTitle}>Booking Statistics</h2>

              <div className={styles.statsGrid}>
                {[
                  { label: "Total Bookings", value: stats?.total ?? 0, icon: "🎫", color: "var(--accent-primary)" },
                  { label: "Confirmed Tickets", value: stats?.confirmed ?? 0, icon: "✅", color: "var(--success)" },
                  { label: "Waitlisted", value: stats?.waitlisted ?? 0, icon: "📋", color: "var(--warning)" },
                  { label: "Tatkal Booked", value: stats?.tatkal ?? 0, icon: "⚡", color: "var(--purple)" },
                  { label: "Cancelled", value: stats?.cancelled ?? 0, icon: "❌", color: "var(--danger)" },
                  { label: "Total Spent", value: `₹${(stats?.totalSpent ?? 0).toLocaleString("en-IN")}`, icon: "💳", color: "var(--accent-primary)" },
                ].map((s) => (
                  <div key={s.label} className={styles.statCard}>
                    <span className={styles.statIcon}>{s.icon}</span>
                    <span className={styles.statValue} style={{ color: s.color }}>{s.value}</span>
                    <span className={styles.statLabel}>{s.label}</span>
                  </div>
                ))}
              </div>

              <div className={styles.quickActions}>
                <h3 className={styles.sectionTitle} style={{ fontSize: "1rem" }}>Quick Actions</h3>
                <div className={styles.actionsRow}>
                  <a href="/dashboard" className="btn btn-primary">🔍 Search Trains</a>
                  <a href="/my-bookings" className="btn btn-outline">🎫 View Bookings</a>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
