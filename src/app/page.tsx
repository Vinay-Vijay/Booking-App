"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";

export default function LandingPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Signup state
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");

  useEffect(() => {
    setError(""); setSuccess("");
  }, [tab]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (signupPassword !== signupConfirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: signupName, email: signupEmail, password: signupPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSuccess("Account created! Redirecting...");
      setTimeout(() => router.push("/dashboard"), 800);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      {/* Background decoration */}
      <div className={styles.bgOrb1} />
      <div className={styles.bgOrb2} />

      <div className={styles.container}>
        {/* Left — hero */}
        <div className={styles.hero}>
          <div className={styles.heroBadge}>🚂 India&apos;s Modern Rail Experience</div>
          <h1 className={styles.heroTitle}>
            Book Your Journey<br />
            <span className={styles.heroAccent}>Across India</span>
          </h1>
          <p className={styles.heroSub}>
            Search thousands of trains, choose your class, and travel with confidence.
            Instant PNR. Waitlist tracking. Tatkal booking.
          </p>
          <div className={styles.heroStats}>
            {[
              { n: "500+", l: "Train Routes" },
              { n: "20+", l: "Stations" },
              { n: "5", l: "Coach Classes" },
            ].map((s) => (
              <div key={s.l} className={styles.statItem}>
                <span className={styles.statNum}>{s.n}</span>
                <span className={styles.statLabel}>{s.l}</span>
              </div>
            ))}
          </div>
          <div className={styles.featureTags}>
            {["✓ Instant Confirmation", "✓ Tatkal Available", "✓ Waitlist Tracking", "✓ Easy Cancellation"].map((f) => (
              <span key={f} className={styles.featureTag}>{f}</span>
            ))}
          </div>
        </div>

        {/* Right — auth card */}
        <div className={styles.authCard}>
          <div className={styles.authHeader}>
            <div className={styles.authLogo}>🚆</div>
            <h2 className={styles.authTitle}>RailBook</h2>
            <p className={styles.authSub}>Your journey starts here</p>
          </div>

          {/* Tabs */}
          <div className={styles.tabs}>
            <button
              className={`${styles.tab} ${tab === "login" ? styles.tabActive : ""}`}
              onClick={() => setTab("login")}
            >
              Login
            </button>
            <button
              className={`${styles.tab} ${tab === "signup" ? styles.tabActive : ""}`}
              onClick={() => setTab("signup")}
            >
              Sign Up
            </button>
          </div>

          {/* Alerts */}
          {error && <div className="alert alert-error animate-in">⚠️ {error}</div>}
          {success && <div className="alert alert-success animate-in">✓ {success}</div>}

          {/* Login Form */}
          {tab === "login" && (
            <form className={styles.form} onSubmit={handleLogin}>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  id="login-email"
                  className="form-input"
                  type="email"
                  placeholder="you@example.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  id="login-password"
                  className="form-input"
                  type="password"
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>
              <button id="login-btn" type="submit" className="btn btn-primary btn-full btn-lg" disabled={loading}>
                {loading ? <><span className="spinner" /> Logging in...</> : "Login →"}
              </button>
              <p className={styles.switchText}>
                Don&apos;t have an account?{" "}
                <button type="button" className={styles.switchLink} onClick={() => setTab("signup")}>
                  Sign up
                </button>
              </p>
            </form>
          )}

          {/* Signup Form */}
          {tab === "signup" && (
            <form className={styles.form} onSubmit={handleSignup}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  id="signup-name"
                  className="form-input"
                  type="text"
                  placeholder="Rahul Kumar"
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  id="signup-email"
                  className="form-input"
                  type="email"
                  placeholder="you@example.com"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  id="signup-password"
                  className="form-input"
                  type="password"
                  placeholder="Min. 6 characters"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <input
                  id="signup-confirm"
                  className="form-input"
                  type="password"
                  placeholder="••••••••"
                  value={signupConfirm}
                  onChange={(e) => setSignupConfirm(e.target.value)}
                  required
                />
              </div>
              <button id="signup-btn" type="submit" className="btn btn-primary btn-full btn-lg" disabled={loading}>
                {loading ? <><span className="spinner" /> Creating account...</> : "Create Account →"}
              </button>
              <p className={styles.switchText}>
                Already have an account?{" "}
                <button type="button" className={styles.switchLink} onClick={() => setTab("login")}>
                  Login
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
