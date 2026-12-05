"use client";

import Link from "next/link";
import { useState } from "react";
import LampIcon from "@/components/ui/LampIcon";
import SleepDial from "@/components/ui/SleepDial";
import { ALL_CITIES, formatHour } from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

const STEPS = [
  [1, "Chat", "Break the ice with good questions, not small talk."],
  [2, "Video call", "If Zoom calling is enabled, talk without sharing phone numbers."],
  [3, "Meet in public", "Pick a busy café and share your meetup plan with a friend."],
  [4, "Visit the flat", "See the place together and agree your House Rules Card."],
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
    desc: "Walk each match up the Compatibility Ladder and build a shared House Rules Card. Optional Zoom calls need setup.",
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

const FAQS = [
  [
    "Is NestMate a dating app?",
    "No. There are no looks-based swipes. We match on how you live: sleep, tidiness, guests, money and more.",
  ],
  [
    "Do you show my phone number?",
    "When optional Zoom calling is enabled, calls use an embedded meeting. Your phone number isn’t shared automatically.",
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
    "Can I pay for a plan or listing?",
    "No. Payments are not enabled, so NestMate does not currently offer paid plans or listing upgrades.",
  ],
  [
    "Which cities?",
    "Members can create profiles and room listings in Bengaluru, Pune, Hyderabad, Delhi NCR, Mumbai, Chennai and Lucknow. Matches depend on who has joined.",
  ],
];

const EXAMPLE_SLEEP = { sb: 1, sw: 8.5 };

export default function Home() {
  const { user } = useNestMate();
  const [mySleep, setMySleep] = useState({ sb: 23, sw: 7 });

  const bedtimeDifference = Math.min(
    (mySleep.sb - EXAMPLE_SLEEP.sb + 24) % 24,
    (EXAMPLE_SLEEP.sb - mySleep.sb + 24) % 24
  );
  const friction =
    bedtimeDifference < 1
      ? "Your bedtimes line up. Suspiciously well."
      : `You sleep at ${formatHour(mySleep.sb)}, the example profile at ${formatHour(EXAMPLE_SLEEP.sb)}. Earplugs may be involved.`;

  return (
    <main>
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <h1>
              Find a flatmate who <span style={{ color: "var(--lamp-ink)" }}>actually fits.</span>
            </h1>
            <p className="lead">
              Built for India’s shared flats. Compare sleep, cleanliness, guests and money before
              you sign an 11-month lease — and see where your routines might clash.
            </p>
            <div className="cta">
              <Link className="btn" href={user ? "/dashboard" : "/signup"}>
                {user ? "Open Dashboard" : "Get started free"}
              </Link>
              <Link className="btn ghost" href="/discover">
                Explore Discover
              </Link>
            </div>
            <p className="home-proof">No looks-based swiping. Just the routines that shape a shared home.</p>
          </div>

          <div className="card lg" aria-labelledby="home-preview-title">
            <div className="row between" style={{ gap: 12, alignItems: "flex-start" }}>
              <div>
                <h2 id="home-preview-title" className="home-preview-title">A lifestyle comparison</h2>
                <p className="home-preview-note">Illustrative only · not a real member</p>
              </div>
            </div>

            <div className="row-wrap" style={{ marginTop: 14 }}>
              <span className="chip good">Work routines</span>
              <span className="chip good">Food habits</span>
              <span className="chip good">Budget</span>
            </div>

            <p className="fric">{friction}</p>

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
                otherBedtime={EXAMPLE_SLEEP.sb}
                otherWaketime={EXAMPLE_SLEEP.sw}
                otherName="Example"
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
              <h2>Find your way around NestMate</h2>
              <p className="dim" style={{ marginTop: 8 }}>
                Start with a profile, explore people and rooms, then take things at a pace that feels right.
              </p>
            </div>
          </div>
          <nav className="home-surfaces" aria-label="Explore NestMate">
            {PRODUCT_SURFACES.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="home-surface"
              >
                <span className="home-surface-title">{item.title}</span>
                <span className="home-surface-description">{item.desc}</span>
                <span className="home-surface-state">{item.tag}</span>
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <section id="how" className="section">
        <div className="wrap">
          <h2>From first hello to a shared set of house rules</h2>
          <p className="dim" style={{ marginTop: 10, maxWidth: 680 }}>
            The Compatibility Ladder gives both people a say in what happens next.
          </p>
          <ol className="home-steps">
            {STEPS.map(([n, t, d]) => (
              <li key={n}>
                <span className="home-step-index">Step {n}</span>
                <h3>{t}</h3>
                <p>{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="why" className="section alt">
        <div className="wrap">
          <h2>Good flatsharing starts with the unglamorous details</h2>
          <ul className="home-feature-list">
            {FEATURES.map(([t, d]) => (
              <li key={t}>
                <h3>{t}</h3>
                <p>{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="safety" className="section">
        <div className="wrap">
          <h2>Safety is part of the design</h2>
          <ul className="home-safety-list">
            <li>
              <h3>Block and hide</h3>
              <p>Safety controls are in the top bar. Report submission will be connected before launch.</p>
            </li>
            <li>
              <h3>Photos only when you agree</h3>
              <p>Chat photos stay off until both flatmates tap to allow them.</p>
            </li>
            <li>
              <h3>Public first meetups</h3>
              <p>Use the safety checklist and create a shareable plan; NestMate does not contact anyone for you.</p>
            </li>
          </ul>
        </div>
      </section>

      <section className="section alt">
        <div className="wrap">
          <h2>Pick your city</h2>
          <p className="dim" style={{ marginTop: 8 }}>
            Browse flatmate profiles or member-posted rooms in your city.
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

      <section id="faq" className="section">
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

      <section className="section alt">
        <div className="wrap" style={{ textAlign: "center" }}>
          <div style={{ display: "inline-flex", marginBottom: 14 }}>
            <LampIcon size={44} glow={0.95} />
          </div>
          <h2>Start with the way you live</h2>
          <p className="dim" style={{ margin: "12px auto 24px", maxWidth: 480 }}>
            Create a lifestyle profile and explore the people and rooms shared by NestMate members.
          </p>
          <div className="cta" style={{ justifyContent: "center" }}>
            <Link className="btn" href={user ? "/discover" : "/signup"}>
              {user ? "Explore flatmates" : "Get started free"}
            </Link>
            <Link className="btn ghost" href="/listings">
              Browse rooms
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
