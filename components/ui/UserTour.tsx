"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import LampIcon from "@/components/ui/LampIcon";
import {
  ChatIcon,
  CompassIcon,
  HomeIcon,
  ShieldIcon,
  SparkleIcon,
} from "@/components/ui/Icons";
import { useNestMate } from "@/lib/store";

const TOUR_STEPS = [
  {
    title: "Welcome to NestMate",
    badge: "Step 1 of 5 · Overview",
    body: "NestMate matches flatmates on how you actually live — sleep, cleanliness, guests, food, and rent — before you sign an 11-month lease. Switch between Warm Lamplight (dark) and Daylight (light) mode anytime in the top bar.",
    ctaLabel: "Open Dashboard",
    ctaHref: "/dashboard",
    icon: "sparkle" as const,
  },
  {
    title: "Build your Lifestyle Fingerprint",
    badge: "Step 2 of 5 · Onboarding",
    body: "Takes under 3 minutes: drag the 24-hour Sleep Dial, set your monthly rent range, and pick up to 5 hard dealbreakers (people who break them never show up in either direction).",
    ctaLabel: "Start 3-min onboarding",
    ctaHref: "/onboarding",
    icon: "sparkle" as const,
  },
  {
    title: "Discover & Honest Friction",
    badge: "Step 3 of 5 · Matching",
    body: "Every card shows Compatibility Rings (0–100), green shared habits, and one coral honest friction line. Click any match for a full 12-category breakdown and dual sleep overlap dial.",
    ctaLabel: "Explore Discover",
    ctaHref: "/discover",
    icon: "compass" as const,
  },
  {
    title: "Compatibility Ladder & House Rules",
    badge: "Step 4 of 5 · Chats",
    body: "Mutual matches unlock real-time chat. Progress together through 4 steps — Chat → Video call → Meet in public → Visit the flat — and agree on a shareable House Rules Card.",
    ctaLabel: "Open Chats",
    ctaHref: "/chats",
    icon: "chat" as const,
  },
  {
    title: "Rooms, Habit Wall & Safety Shield",
    badge: "Step 5 of 5 · Trust",
    body: "Browse verified room listings with your fit score, turn red flags on the Habit Wall into dealbreakers, verify badges on Trust & Safety, or use the top-bar Safety button on any screen.",
    ctaLabel: "Browse Listings",
    ctaHref: "/listings",
    icon: "shield" as const,
  },
];

const AUTH_ROUTES = ["/login", "/signup", "/forgot-password", "/account"];

export default function UserTour() {
  const pathname = usePathname();
  const { tourOpen, completeTour } = useNestMate();
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (tourOpen) setIdx(0);
  }, [tourOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tourOpen && e.key === "Escape") completeTour();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tourOpen, completeTour]);

  if (!tourOpen || AUTH_ROUTES.includes(pathname)) return null;

  const step = TOUR_STEPS[idx];
  const isLast = idx === TOUR_STEPS.length - 1;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="NestMate interactive tour"
      onClick={(e) => {
        if (e.target === e.currentTarget) completeTour();
      }}
    >
      <div className="modal-panel" style={{ maxWidth: 520 }}>
        <div className="row between" style={{ marginBottom: 14 }}>
          <div className="row gap">
            <LampIcon size={24} glow={(idx + 1) / TOUR_STEPS.length} />
            <span className="num sm" style={{ color: "var(--lamp-ink)" }}>
              {step.badge}
            </span>
          </div>
          <button
            type="button"
            className="btn subtle small"
            onClick={completeTour}
          >
            Skip tour
          </button>
        </div>

        <div className="meter" style={{ marginBottom: 18 }}>
          <i style={{ width: `${((idx + 1) / TOUR_STEPS.length) * 100}%` }} />
        </div>

        <div
          className="card"
          style={{ background: "var(--surface-2)", padding: 18, marginBottom: 18 }}
        >
          <div className="row gap" style={{ marginBottom: 10 }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: "var(--surface)",
                border: "1px solid var(--line)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--lamp-ink)",
                flex: "none",
              }}
            >
              {step.icon === "compass" ? (
                <CompassIcon size={17} />
              ) : step.icon === "chat" ? (
                <ChatIcon size={17} />
              ) : step.icon === "shield" ? (
                <ShieldIcon size={17} />
              ) : step.icon === "sparkle" ? (
                <SparkleIcon size={17} />
              ) : (
                <HomeIcon size={17} />
              )}
            </span>
            <h2 style={{ fontSize: 22 }}>{step.title}</h2>
          </div>
          <p className="dim" style={{ lineHeight: 1.6 }}>
            {step.body}
          </p>
          <div style={{ marginTop: 14 }}>
            <Link
              href={step.ctaHref}
              className="btn ghost small"
              onClick={completeTour}
            >
              {step.ctaLabel} →
            </Link>
          </div>
        </div>

        <div className="row between" style={{ gap: 10 }}>
          <button
            type="button"
            className="btn subtle"
            style={{ visibility: idx > 0 ? "visible" : "hidden" }}
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
          >
            Back
          </button>

          <div className="row" style={{ gap: 6 }} aria-hidden="true">
            {TOUR_STEPS.map((s, i) => (
              <span
                key={s.title}
                style={{
                  width: i === idx ? 18 : 7,
                  height: 7,
                  borderRadius: 999,
                  background: i === idx ? "var(--lamp)" : "var(--line)",
                  transition: "width 0.2s",
                }}
              />
            ))}
          </div>

          {isLast ? (
            <button type="button" className="btn" onClick={completeTour}>
              Finish tour
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => setIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
            >
              Next
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
