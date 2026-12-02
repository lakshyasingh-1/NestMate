"use client";

import Link from "next/link";
import { useMemo } from "react";
import CompatibilityRings from "@/components/ui/CompatibilityRings";
import { ChatIcon, CompassIcon, SparkleIcon } from "@/components/ui/Icons";
import LampIcon from "@/components/ui/LampIcon";
import VerificationBadge from "@/components/ui/VerificationBadge";
import {
  BADGE_DEFS,
  DEALBREAKER_LABELS,
  evaluateMatches,
  formatHour,
  formatInr,
  getProfileCompletion,
  LADDER_STEPS,
  profileToMatcherCriteria,
} from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

export default function DashboardPage() {
  const {
    user,
    emailVerified,
    state,
    allChats,
    publicUsers,
    cloudSynced,
    toggleHidden,
    restartTour,
  } = useNestMate();

  const completion = useMemo(() => getProfileCompletion(state.profile), [state.profile]);
  const criteria = useMemo(() => profileToMatcherCriteria(state.profile), [state.profile]);
  const { shown, out } = useMemo(
    () => evaluateMatches(criteria, state.blocked, publicUsers),
    [criteria, state.blocked, publicUsers]
  );

  const badgeCount = Object.values(state.badges).filter(Boolean).length;
  const topMatches = shown.slice(0, 3);
  const cityListings = state.listings.filter(
    (l) => !state.profile.city || l.city === state.profile.city
  );
  const topStory = [...state.stories].sort((a, b) => b.v - a.v)[0];

  const chartBuckets = useMemo(() => {
    const great = shown.filter((m) => m.score >= 85).length;
    const good = shown.filter((m) => m.score >= 70 && m.score < 85).length;
    const moderate = shown.filter((m) => m.score < 70).length;
    const maxCount = Math.max(1, great, good, moderate, out.length);
    return [
      { label: "85+ Great fit", count: great, color: "var(--match)" },
      { label: "70–84 Good fit", count: good, color: "var(--lamp)" },
      { label: "<70 Friction", count: moderate, color: "var(--friction)" },
      { label: "Filtered out", count: out.length, color: "var(--dim)" },
    ].map((b) => ({ ...b, pct: Math.round((b.count / maxCount) * 100) }));
  }, [out.length, shown]);

  return (
    <main className="page-shell">
      <div className="wrap">
        <div className="page-head">
          <div>
            <div className="row-wrap" style={{ marginBottom: 8 }}>
              <LampIcon size={24} glow={completion.pct / 100} />
              <span className="num dim sm">
                {user
                  ? cloudSynced
                    ? "FIREBASE SYNCED"
                    : "SIGNED IN · LOCAL CACHE"
                  : "DEMO MODE · SIGN IN TO SAVE TO CLOUD"}
              </span>
            </div>
            <h1>Hey, {state.profile.name || user?.displayName || "Flatmate"}</h1>
            <p className="dim" style={{ marginTop: 6 }}>
              {state.profile.city} · {state.profile.locs[0] || "All areas"} · Budget{" "}
              <span className="num">
                {formatInr(state.profile.b[0])}–{formatInr(state.profile.b[1])}
              </span>
              {state.profile.womenOnly && " · Women-only mode"}
            </p>
          </div>

          <div className="row-wrap">
            <button type="button" className="btn subtle small" onClick={restartTour}>
              <SparkleIcon size={14} color="var(--lamp-ink)" />
              Take tour
            </button>
            {user && !emailVerified && (
              <Link className="btn subtle" href="/account">
                Verify email
              </Link>
            )}
            {!state.onboarded && (
              <Link className="btn" href="/onboarding">
                Finish 3-min onboarding
              </Link>
            )}
            <Link className="btn ghost" href="/discover">
              <CompassIcon size={15} />
              Open Discover ({shown.length})
            </Link>
          </div>
        </div>

        {/* Top status strip */}
        <div className="grid g3">
          <div className="card">
            <div className="row between">
              <b>Profile completion</b>
              <span className="num" style={{ color: "var(--lamp-ink)" }}>
                {completion.pct}%
              </span>
            </div>
            <div className="meter" style={{ margin: "10px 0" }}>
              <i style={{ width: `${completion.pct}%` }} />
            </div>
            <p className="dim sm">
              {completion.missing.length
                ? `Add ${completion.missing.slice(0, 2).join(", ")} to hit 80%+.`
                : "Your profile is 100% ready for matching."}
            </p>
            <div className="row-wrap" style={{ marginTop: 12 }}>
              <Link className="btn subtle small" href="/profile">
                Edit profile
              </Link>
              <Link className="btn subtle small" href="/onboarding">
                Re-run onboarding
              </Link>
            </div>
          </div>

          <div className="card">
            <div className="row between">
              <b>Trust badges</b>
              <span className="num" style={{ color: "var(--verified)" }}>
                {badgeCount} / 4
              </span>
            </div>
            <div className="row-wrap" style={{ marginTop: 12 }}>
              {BADGE_DEFS.map(([k, label, tip]) => (
                <VerificationBadge
                  key={k}
                  label={label}
                  tip={tip}
                  verified={state.badges[k]}
                />
              ))}
            </div>
            <div className="row between" style={{ marginTop: 14 }}>
              <Link className="btn subtle small" href="/trust">
                Verify more
              </Link>
              <button type="button" className="btn subtle small" onClick={toggleHidden}>
                {state.hidden ? "Profile hidden" : "Visible in feed"}
              </button>
            </div>
          </div>

          <div className="card">
            <div className="row between">
              <b>City match breakdown</b>
              <span className="num dim sm">
                {formatHour(state.profile.ls.sb)} → {formatHour(state.profile.ls.sw)}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
              {chartBuckets.map((b) => (
                <div
                  key={b.label}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "98px 1fr 24px",
                    gap: 8,
                    alignItems: "center",
                    fontSize: 12,
                  }}
                >
                  <span className="dim">{b.label}</span>
                  <div style={{ height: 7, background: "var(--surface-2)", borderRadius: 4, overflow: "hidden" }}>
                    <i
                      style={{
                        display: "block",
                        height: "100%",
                        width: `${b.pct}%`,
                        background: b.color,
                        borderRadius: 4,
                      }}
                    />
                  </div>
                  <b className="num" style={{ textAlign: "right" }}>
                    {b.count}
                  </b>
                </div>
              ))}
            </div>
            <p className="dim sm" style={{ marginTop: 10 }}>
              Dealbreakers ({state.profile.db.length}/5):{" "}
              {state.profile.db.length
                ? state.profile.db.map((d) => DEALBREAKER_LABELS[d]).join(", ")
                : "None set"}
            </p>
          </div>
        </div>

        {/* Top Matches + Active Chats */}
        <div className="grid g2" style={{ marginTop: 28 }}>
          <section className="card lg">
            <div className="row between" style={{ marginBottom: 14 }}>
              <div>
                <h2>Top matches in {state.profile.city}</h2>
                <p className="dim sm">Ranked by your lifestyle fingerprint</p>
              </div>
              <Link className="btn ghost small" href="/discover">
                See all {shown.length}
              </Link>
            </div>

            {topMatches.length === 0 ? (
              <div className="card" style={{ background: "var(--surface-2)" }}>
                <b>No matches under current filters</b>
                <p className="dim sm" style={{ marginTop: 6 }}>
                  Try relaxing a dealbreaker or changing city on Discover.
                </p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {topMatches.map((m) => (
                  <Link
                    key={m.o.id}
                    href="/discover"
                    className="card clickable"
                    style={{
                      background: "var(--surface-2)",
                      textDecoration: "none",
                      color: "inherit",
                      padding: 14,
                    }}
                  >
                    <div className="row between">
                      <div>
                        <b style={{ fontFamily: "var(--f-head)", fontSize: 18 }}>
                          {m.o.name}, {m.o.age}
                        </b>
                        <div className="dim sm">
                          {m.o.job} · {m.o.locs[0]}
                        </div>
                      </div>
                      <CompatibilityRings score={m.score} width={52} showScore />
                    </div>
                    <div className="row-wrap" style={{ marginTop: 10 }}>
                      {m.shared.slice(0, 2).map((s) => (
                        <span key={s} className="chip good">
                          {s}
                        </span>
                      ))}
                    </div>
                    <p className="fric">{m.fric}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="card lg">
            <div className="row between" style={{ marginBottom: 14 }}>
              <div>
                <h2>Active chats & ladder</h2>
                <p className="dim sm">
                  {allChats.length} mutual matches · {state.likedIds.length} liked · {state.savedIds.length} saved
                </p>
              </div>
              <Link className="btn ghost small" href="/chats">
                Open Chats
              </Link>
            </div>

            {allChats.length === 0 ? (
              <div className="card" style={{ background: "var(--surface-2)", padding: 20 }}>
                <div className="row gap" style={{ marginBottom: 8 }}>
                  <ChatIcon size={16} color="var(--lamp-ink)" />
                  <b>No active chats yet</b>
                </div>
                <p className="dim sm">
                  Explore Discover and tap Like on compatible flatmates. When it’s mutual, your chat opens automatically.
                </p>
                <Link className="btn small" href="/discover" style={{ marginTop: 12 }}>
                  Find flatmates
                </Link>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {allChats.slice(0, 4).map((c) => (
                  <Link
                    key={c.id}
                    href={`/chats?id=${encodeURIComponent(c.id)}`}
                    className="card clickable"
                    style={{
                      background: "var(--surface-2)",
                      textDecoration: "none",
                      color: "inherit",
                      padding: 14,
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: "50%",
                        border: "1px solid var(--lamp)",
                        background: "var(--surface)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontFamily: "var(--f-head)",
                        fontWeight: 700,
                        fontSize: 20,
                        color: "var(--lamp-ink)",
                        flex: "none",
                      }}
                    >
                      {c.name[0]}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="row between">
                        <b>
                          {c.name}, {c.age}
                        </b>
                        <span className="num" style={{ color: "var(--lamp-ink)", fontSize: 15 }}>
                          {c.score}
                        </span>
                      </div>
                      <div
                        className="dim sm"
                        style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                      >
                        {c.msgs[c.msgs.length - 1]?.text || "Photo"}
                      </div>
                      <div className="sm" style={{ color: "var(--lamp-ink)", marginTop: 2 }}>
                        Step {c.step + 1} of 4 · {LADDER_STEPS[c.step]}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Listings & Habit Wall Strip */}
        <div className="grid g2" style={{ marginTop: 24 }}>
          <section className="card">
            <div className="row between" style={{ marginBottom: 12 }}>
              <h3>Rooms in {state.profile.city}</h3>
              <Link className="sm" href="/listings">
                Browse all ({state.listings.length}) →
              </Link>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {(cityListings.length ? cityListings : state.listings).slice(0, 2).map((l) => (
                <Link
                  key={l.id}
                  href={`/listings?city=${encodeURIComponent(l.city)}`}
                  className="card clickable"
                  style={{
                    background: "var(--surface-2)",
                    textDecoration: "none",
                    color: "inherit",
                    padding: 14,
                  }}
                >
                  <div className="row between">
                    <div>
                      <b className="num" style={{ color: "var(--lamp-ink)", fontSize: 18 }}>
                        {formatInr(l.rent)}/mo
                      </b>
                      <div className="dim sm">
                        {l.title} · {l.loc}, {l.city}
                      </div>
                    </div>
                    <CompatibilityRings score={l.fit} width={44} showScore />
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="row between" style={{ marginBottom: 12 }}>
              <h3>Trending on Habit Wall</h3>
              <Link className="sm" href="/wall">
                Read all stories →
              </Link>
            </div>
            {topStory && (
              <div className="card" style={{ background: "var(--surface-2)", padding: 16 }}>
                <span className="tag">{topStory.c}</span>
                <p style={{ fontFamily: "var(--f-head)", fontSize: 18, marginTop: 10 }}>
                  “{topStory.t}”
                </p>
                <div className="row between" style={{ marginTop: 12 }}>
                  <span className="num dim sm">▲ {topStory.v} upvotes</span>
                  <Link className="btn subtle small" href="/wall">
                    Add to dealbreakers
                  </Link>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
