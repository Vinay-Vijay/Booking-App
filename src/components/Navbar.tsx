"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import styles from "./Navbar.module.css";

interface NavbarProps {
  /** Highlight a nav link as active */
  activePage?: "dashboard" | "my-bookings" | "profile";
}

interface UserInfo {
  name: string;
  email: string;
}

export default function Navbar({ activePage }: NavbarProps) {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) setUser(data.user);
      })
      .catch(() => {});
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleLogout() {
    setDropdownOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
  }

  const initial = user?.name?.[0]?.toUpperCase() ?? "U";

  return (
    <nav className="navbar">
      {/* Brand */}
      <a href="/dashboard" className="navbar-brand">
        <div className="navbar-logo">🚆</div>
        Rail<span>Book</span>
      </a>

      {/* Nav links */}
      <div className={styles.navLinks}>
        <a
          href="/dashboard"
          className={`${styles.navLink} ${activePage === "dashboard" ? styles.navLinkActive : ""}`}
        >
          🔍 Search
        </a>
        <a
          href="/my-bookings"
          className={`${styles.navLink} ${activePage === "my-bookings" ? styles.navLinkActive : ""}`}
        >
          🎫 My Bookings
        </a>
      </div>

      {/* Profile dropdown */}
      <div className={styles.profileArea} ref={dropdownRef}>
        <button
          id="profile-menu-btn"
          className={styles.profileBtn}
          onClick={() => setDropdownOpen((o) => !o)}
          aria-label="Open profile menu"
          aria-expanded={dropdownOpen}
        >
          <div className={styles.avatar}>{initial}</div>
          {user && <span className={styles.userName}>{user.name}</span>}
          <svg
            className={`${styles.chevron} ${dropdownOpen ? styles.chevronOpen : ""}`}
            width="14" height="14" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        {dropdownOpen && (
          <div className={styles.dropdown}>
            {user && (
              <div className={styles.dropdownHeader}>
                <div className={styles.dropdownAvatar}>{initial}</div>
                <div>
                  <div className={styles.dropdownName}>{user.name}</div>
                  <div className={styles.dropdownEmail}>{user.email}</div>
                </div>
              </div>
            )}
            <div className={styles.dropdownDivider} />
            <a
              id="profile-link"
              href="/profile"
              className={styles.dropdownItem}
              onClick={() => setDropdownOpen(false)}
            >
              <span className={styles.dropdownIcon}>👤</span>
              View Profile
            </a>
            <a
              href="/my-bookings"
              className={styles.dropdownItem}
              onClick={() => setDropdownOpen(false)}
            >
              <span className={styles.dropdownIcon}>🎫</span>
              My Bookings
            </a>
            <div className={styles.dropdownDivider} />
            <button
              id="logout-dropdown-btn"
              className={`${styles.dropdownItem} ${styles.dropdownLogout}`}
              onClick={handleLogout}
            >
              <span className={styles.dropdownIcon}>🚪</span>
              Logout
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
