"use client";

import Link from "next/link";
import { firebaseReady } from "@/lib/firebase";
import { useNestMate } from "@/lib/store";

export default function Footer() {
  const { authReady, user, restartTour } = useNestMate();
  const showAppLinks = !firebaseReady || (authReady && !!user);

  return (
    <footer className="site-footer">
      <div className="wrap row between" style={{ flexWrap: "wrap", gap: 16 }}>
        <div>
          <strong style={{ color: "var(--text)", fontFamily: "var(--f-head)" }}>
            Nest<span style={{ color: "var(--lamp-ink)" }}>Mate</span>
          </strong>{" "}
          <span>· Built for India · Privacy-conscious design</span>
        </div>
        {showAppLinks && (
          <div className="footer-links">
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/discover">Discover</Link>
            <Link href="/listings">Listings</Link>
            <Link href="/chats">Chats</Link>
            <Link href="/wall">Habit Wall</Link>
            <Link href="/trust">Trust & Safety</Link>
            <Link href="/onboarding">Onboarding</Link>
            <Link href="/profile">Profile</Link>
            <Link href="/account">Account</Link>
            <button
              type="button"
              onClick={restartTour}
              style={{
                background: "none",
                border: 0,
                padding: 0,
                font: "inherit",
                color: "var(--lamp-ink)",
                cursor: "pointer",
              }}
            >
              Restart tour
            </button>
          </div>
        )}
      </div>
    </footer>
  );
}
