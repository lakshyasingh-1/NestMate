"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import CompatibilityRings from "@/components/ui/CompatibilityRings";
import LampIcon from "@/components/ui/LampIcon";
import SleepDial from "@/components/ui/SleepDial";
import VerificationBadge from "@/components/ui/VerificationBadge";
import { ALL_CITIES, formatHour, sharedSleepHours } from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

const STEPS = [
  ["01", "Chat", "Break the ice with good questions, not small talk."],
  ["02", "Video call", "A short 10-minute call inside NestMate. No phone numbers shared."],
  ["03", "Meet in public", "Pick a busy café and share your meetup plan with a friend."],
  ["04", "Visit the flat", "See the place together and agree your House Rules Card."],
];

const FEATURES = [
  [
    "Lifestyle fingerprint",
    "Sleep, cleanliness, smoking, guests, noise, food and money. The things that actually cause fights.",
  ],
  [
    "Honest friction",
    "Every match shows what you share and one real clash, like “You sleep at 23:00, they sleep at 01:00”.",
  ],
  [
    "Dealbreakers are filters",
    "Mark up to five hard filters in both directions. People who break them never show up.",
  ],
  [
    "Trust badges",
    "Identity, selfie and work-verification flows are previews and are not connected to verification providers.",
  ],
  [
    "House Rules Card",
    "Agree on cleaning, guests, quiet hours and bills before you decide. Export as an image or share on WhatsApp.",
  ],
  [
    "Women-only mode",
    "Women-only matching filters by profile gender; profiles are not identity-verified.",
  ],
];

const PRODUCT_SURFACES = [
  {
    href: "/discover",
    tag: "Live member profiles",
    title: "Discover & Matching",
    desc: "Swipe or browse your daily 10 compatible flatmates with full 12-category breakdown and sleep overlap.",
  },
  {
    href: "/listings",
    tag: "Live room listings",
    title: "Room Listings",
    desc: "Browse member-posted rooms with fit score, rent, deposit, amenities and move-in date.",
  },
  {
    href: "/chats",
    tag: "4-step ladder · Video",
    title: "Chats & House Rules",
    desc: "Walk each match up the Compatibility Ladder, start a video call, and build a shared House Rules Card.",
  },
  {
    href: "/wall",
    tag: "Private notes preview",
    title: "Habit Wall",
    desc: "Keep private notes about habits. Public sharing and moderation are not connected yet.",
  },
  {
    href: "/trust",
    tag: "Verification previews",
    title: "Trust & Safety",
    desc: "Explore verification previews, manage privacy settings, block or hide profiles, and export your data.",
  },
  {
    href: "/onboarding",
    tag: "Under 3 minutes",
    title: "Lifestyle Onboarding",
    desc: "Set your budget, drag the 24-hour sleep dial, and configure up to 5 hard dealbreakers.",
  },
];

const PLANS = [
  ["Free", "₹0", false, ["Your lifestyle profile", "10 curated matches a day", "Chat after a mutual match"]],
  ["Plus", "₹149/month", true, ["Unlimited matches", "See who liked you", "Advanced filters", "Priority in the feed"]],
  ["Verified listing", "₹199 to ₹499", false, ["30 days live", "Verified badge", "Shows your fit with seekers"]],
  ["Concierge", "₹499 once", false, ["Assisted matching", "A human checks your shortlist"]],
];

const FAQS = [
  [
    "Is NestMate a dating app?",
    "No. There are no looks-based swipes. We match on how you live: sleep, tidiness, guests, money and more.",
  ],
  [
    "Do you show my phone number?",
    "Never by default. Chat and video calls happen inside NestMate until you choose otherwise.",
  ],
  [
    "How does verification work?",
    "Verification flows are previews and are not connected to identity or work verification providers yet. Don’t treat preview badges as identity proof.",
  ],
  [
    "What about my data?",
    "We follow India’s DPDP Act 2023: clear consent, a data export and deletion of saved NestMate data. We don’t sell your data and there are no ads in your match feed.",
  ],
  [
    "Which cities?",
    "Members can create profiles and room listings in Bengaluru, Pune, Hyderabad, Delhi NCR, Mumbai, Chennai and Lucknow. Matches depend on who has joined.",
  ],
];

const AARAV_SLEEP = { sb: 1, sw: 8.5 };

export default function Home() {
  const { user } = useNestMate();
  const [mySleep, setMySleep] = useState({ sb: 23, sw: 7 });

  const livePreview = useMemo(() => {
    const { hours: overlapHours, ratio: sleepRatio } = sharedSleepHours(mySleep, AARAV_SLEEP);
    const score = Math.round(66 + sleepRatio * 24);
    const diff = Math.min(
      (mySleep.sb - AARAV_SLEEP.sb + 24) % 24,
      (AARAV_SLEEP.sb - mySleep.sb + 24) % 24
    );
    const friction =
      diff < 1
        ? "Your bedtimes line up. Suspiciously well."
        : `You sleep at ${formatHour(mySleep.sb)}, Aarav sleeps at ${formatHour(AARAV_SLEEP.sb)}. Earplugs may be involved.`;
    return { score, friction, overlapHours };
  }, [mySleep]);

  return (
    <main>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <span className="pill">
              <LampIcon size={16} glow={0.9} />
              Thoughtful flatmate matches · Built for India
            </span>
            <h1>
              Find a flatmate who <span style={{ color: "var(--lamp-ink)" }}>actually fits.</span>
            </h1>
            <p className="lead">
              An 11-month lease is a long time to share a kitchen. Match on sleep, cleanliness,
              guests and money before you sign — with one honest friction line on every match.
            </p>
            <div className="cta">
              <Link className="btn" href={user ? "/dashboard" : "/signup"}>
                {user ? "Open Dashboard" : "Get started free"}
              </Link>
              <Link className="btn ghost" href="/discover">
                Explore Discover
              </Link>
              <Link className="btn subtle" href="/onboarding">
                Try 3-min onboarding
              </Link>
            </div>
            <div className="row-wrap" style={{ marginTop: 22 }}>
              <VerificationBadge
                label="Verification preview"
                tip="Verification flows are previews and are not connected to a live verification provider."
                verified={false}
              />
              <span className="tag">No looks-based swiping</span>
              <span className="tag">DPDP Act 2023</span>
            </div>
          </div>

          <div className="card lg" aria-label="Interactive match preview card">
            <div className="row between" style={{ gap: 12, alignItems: "flex-start" }}>
              <div>
                <div className="row-wrap" style={{ gap: 8 }}>
                  <b style={{ fontSize: 22, fontFamily: "var(--f-head)" }}>Aarav, 27</b>
                  <span className="tag">Example profile · not a real member</span>
                </div>
                <div className="dim sm" style={{ marginTop: 4 }}>
                  Investment associate · Koramangala, Bengaluru
                </div>
              </div>
              <CompatibilityRings score={livePreview.score} width={64} showScore />
            </div>

            <div className="row-wrap" style={{ marginTop: 14 }}>
              <span className="chip good">Both WFH</span>
              <span className="chip good">Veg kitchen</span>
              <span className="chip good">Koramangala</span>
            </div>

            <p className="fric">{livePreview.friction}</p>

            <div
              style={{
                marginTop: 18,
                paddingTop: 16,
                borderTop: "1px solid var(--line)",
              }}
            >
              <div className="row between sm" style={{ marginBottom: 10 }}>
                <span style={{ fontWeight: 600 }}>Live sleep dial preview</span>
                <span className="dim">Drag amber handles</span>
              </div>
              <SleepDial
                bedtime={mySleep.sb}
                waketime={mySleep.sw}
                onChange={setMySleep}
                otherBedtime={AARAV_SLEEP.sb}
                otherWaketime={AARAV_SLEEP.sw}
                otherName="Aarav"
                size={210}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="wrap">
          <div className="page-head" style={{ marginBottom: 28 }}>
            <div>
              <h2>Every room of NestMate, built for the web</h2>
              <p className="dim" style={{ marginTop: 8 }}>
                Explore the flatmate experience — from lifestyle matching to House Rules and member-posted rooms.
              </p>
            </div>
            <Link className="btn ghost small" href="/dashboard">
              Open Dashboard
            </Link>
          </div>
          <div className="grid g3">
            {PRODUCT_SURFACES.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="card clickable"
                style={{ textDecoration: "none", color: "inherit", display: "block" }}
              >
                <span className="tag" style={{ color: "var(--lamp-ink)", marginBottom: 12 }}>
                  {item.tag}
                </span>
                <h3>{item.title}</h3>
                <p className="dim" style={{ marginTop: 8, fontSize: 15 }}>
                  {item.desc}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="section">
        <div className="wrap">
          <h2>From “I need a flatmate” to “I chose one”</h2>
          <p className="dim" style={{ marginTop: 10 }}>
            The Compatibility Ladder replaces one rushed WhatsApp call. Each step opens only when both of you agree.
          </p>
          <div className="grid g4" style={{ marginTop: 28 }}>
            {STEPS.map(([n, t, d]) => (
              <div className="card" key={n}>
                <div className="step-num">{n}</div>
                <h3>{t}</h3>
                <p className="dim" style={{ marginTop: 8 }}>
                  {d}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="why" className="section alt">
        <div className="wrap">
          <h2>Built on how you live, not how you look</h2>
          <div className="grid g3" style={{ marginTop: 28 }}>
            {FEATURES.map(([t, d]) => (
              <div className="card" key={t}>
                <h3>{t}</h3>
                <p className="dim" style={{ marginTop: 8 }}>
                  {d}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="safety" className="section">
        <div className="wrap">
          <h2>Safety is part of the design</h2>
          <div className="grid g3" style={{ marginTop: 28 }}>
            <div className="card">
              <h3>Block and hide</h3>
              <p className="dim" style={{ marginTop: 8 }}>
                Safety controls are in the top bar. Report submission will be connected before launch.
              </p>
            </div>
            <div className="card">
              <h3>Photos only when you agree</h3>
              <p className="dim" style={{ marginTop: 8 }}>
                Chat photos stay off until both flatmates tap to allow them.
              </p>
            </div>
            <div className="card">
              <h3>Public first meetups</h3>
              <p className="dim" style={{ marginTop: 8 }}>
                Use the safety checklist and create a shareable plan; NestMate does not contact anyone for you.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="section alt">
        <div className="wrap">
          <h2>Pricing preview</h2>
          <p className="dim" style={{ marginTop: 10 }}>
            Matching is free. Payments aren’t enabled yet; displayed amounts are examples and no charge is made.
          </p>
          <div className="grid g4" style={{ marginTop: 28 }}>
            {PLANS.map(([n, p, hot, items]) => (
              <div className={`card plan${hot ? " hot" : ""}`} key={n as string}>
                <h3>{n as string}</h3>
                <div className="price">{p as string}</div>
                <ul>
                  {(items as string[]).map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>Pick your city</h2>
          <p className="dim" style={{ marginTop: 8 }}>
            Jump straight into flatmate matching or member-posted rooms in your city.
          </p>
          <div className="row-wrap" style={{ marginTop: 20, gap: 10 }}>
            {ALL_CITIES.map((c) => (
              <Link
                key={c}
                href={`/discover?city=${encodeURIComponent(c)}`}
                className="chip"
                style={{ textDecoration: "none" }}
              >
                {c}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="section alt">
        <div className="wrap" style={{ maxWidth: 780 }}>
          <h2>Questions</h2>
          <div style={{ marginTop: 20 }}>
            {FAQS.map(([q, a]) => (
              <details className="faq" key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap" style={{ textAlign: "center" }}>
          <div style={{ display: "inline-flex", marginBottom: 14 }}>
            <LampIcon size={44} glow={0.95} />
          </div>
          <h2>Your next flatmate should be a good fit</h2>
          <p className="dim" style={{ margin: "12px auto 24px", maxWidth: 480 }}>
            Create a free Firebase-backed account, or jump right into Discover and see how our matching engine scores compatibility.
          </p>
          <div className="cta" style={{ justifyContent: "center" }}>
            <Link className="btn" href={user ? "/discover" : "/signup"}>
              {user ? "Find flatmates now" : "Get started free"}
            </Link>
            <Link className="btn ghost" href="/dashboard">
              View dashboard
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
