"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import CompatibilityRings from "@/components/ui/CompatibilityRings";
import { BookmarkIcon, ChatIcon, CloseIcon, HeartIcon } from "@/components/ui/Icons";
import SleepDial from "@/components/ui/SleepDial";
import VerificationBadge from "@/components/ui/VerificationBadge";
import {
  ALL_CITIES,
  DEALBREAKER_OPTIONS,
  type DealbreakerKey,
  evaluateMatches,
  type EvaluatedMatch,
  formatHour,
  formatInr,
  type Gender,
  LOCATIONS,
  profileToMatcherCriteria,
  SEED_PROFILES,
  type UserProfile,
} from "@/lib/nestmate-data";
import { firebaseReady, firestoreEnabled } from "@/lib/firebase";
import { useNestMate } from "@/lib/store";

function DiscoverContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialCity = searchParams.get("city");

  const {
    state,
    user,
    allChats,
    publicUsers,
    blockedUids,
    blockedByUids,
    incomingLikeUids,
    updateProfile,
    toggleDealbreaker,
    swipeProfile,
    resetSwipes,
    showToast,
  } = useNestMate();
  const [feedMode, setFeedMode] = useState<"deck" | "all" | "saved">("deck");
  const [selectedMatch, setSelectedMatch] = useState<EvaluatedMatch | null>(null);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const appliedCityRef = useRef<string | null>(null);
  const includeDemoProfiles =
    process.env.NODE_ENV !== "production" && (!firebaseReady || !firestoreEnabled);

  // Sync URL ?city=... only when the query parameter itself changes
  useEffect(() => {
    if (initialCity && ALL_CITIES.includes(initialCity) && appliedCityRef.current !== initialCity) {
      appliedCityRef.current = initialCity;
      updateProfile((p) => ({
        ...p,
        city: initialCity,
        locs: LOCATIONS[initialCity] ? [LOCATIONS[initialCity][0]] : [],
      }));
    }
  }, [initialCity, updateProfile]);

  const criteria = useMemo(() => profileToMatcherCriteria(state.profile), [state.profile]);
  const visiblePublicUsers = useMemo(
    () =>
      publicUsers.filter(
        (person) =>
          !person.uid ||
          (!blockedUids.includes(person.uid) && !blockedByUids.includes(person.uid))
      ),
    [blockedByUids, blockedUids, publicUsers]
  );
  const { shown, out, inCity } = useMemo(
    () => evaluateMatches(criteria, state.blocked, visiblePublicUsers, includeDemoProfiles),
    [criteria, state.blocked, visiblePublicUsers, includeDemoProfiles]
  );
  const savedPool = useMemo(
    () =>
      evaluateMatches(
        { ...criteria, city: "Any city", wo: false, db: [] },
        state.blocked,
        visiblePublicUsers,
        includeDemoProfiles
      ).shown,
    [criteria, state.blocked, visiblePublicUsers, includeDemoProfiles]
  );
  const unpassedMatches = useMemo(
    () => shown.filter((match) => !state.passedIds.includes(match.o.id)),
    [shown, state.passedIds]
  );
  const savedMatches = useMemo(
    () =>
      savedPool.filter(
        (match) =>
          state.savedIds.includes(match.o.id) && !state.passedIds.includes(match.o.id)
      ),
    [savedPool, state.savedIds, state.passedIds]
  );

  // Deck candidates (daily 10 minus already swiped in this session/history)
  const dailyTen = useMemo(() => shown.slice(0, 10), [shown]);
  const remainingDeck = useMemo(
    () =>
      dailyTen.filter(
        (m) =>
          !state.likedIds.includes(m.o.id) &&
          !state.passedIds.includes(m.o.id) &&
          !state.savedIds.includes(m.o.id)
      ),
    [dailyTen, state.likedIds, state.passedIds, state.savedIds]
  );

  const currentCard = remainingDeck[0] || null;
  const nextCard = remainingDeck[1] || null;

  const openChat = (profile: typeof shown[number]["o"], score: number) => {
    const existingChat = allChats.find((chat) =>
      profile.isRealUser && profile.uid
        ? chat.peerUid === profile.uid || chat.participants?.includes(profile.uid)
        : chat.id === `chat-${profile.id}` ||
          (!chat.isRealUser && chat.name.toLowerCase() === profile.name.toLowerCase())
    );
    if (existingChat) {
      router.push(`/chats?id=${encodeURIComponent(existingChat.id)}`);
      return;
    }

    const { mutual } = swipeProfile(profile, score, "like");
    if (mutual) {
      const chatId =
        profile.isRealUser && profile.uid && user
          ? [user.uid, profile.uid].sort().join("__")
          : `chat-${profile.id}`;
      router.push(`/chats?id=${encodeURIComponent(chatId)}`);
    } else {
      showToast(`Chat opens after ${profile.name} likes you back. Your like is saved for later.`);
    }
  };

  // Interactive drag state for the top card
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, moved: false });
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (selectedMatch) {
        if (e.key === "Escape") setSelectedMatch(null);
        return;
      }
      if (feedMode !== "deck" || !currentCard) return;
      if (["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === "ArrowRight") swipeProfile(currentCard.o, currentCard.score, "like");
      else if (e.key === "ArrowLeft") swipeProfile(currentCard.o, currentCard.score, "pass");
      else if (e.key === "ArrowUp") {
        e.preventDefault();
        swipeProfile(currentCard.o, currentCard.score, "save");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentCard, feedMode, selectedMatch, swipeProfile]);

  const stamp =
    dragOffset.x > 40
      ? { text: "LIKE", color: "var(--match)" }
      : dragOffset.x < -40
      ? { text: "PASS", color: "var(--friction)" }
      : dragOffset.y < -40
      ? { text: "SAVED", color: "var(--verified)" }
      : null;

  const p = state.profile;
  const cityAreas = LOCATIONS[p.city] || [];

  const checkSharedAndFric = shown.every((r) => r.shared.length >= 1 && r.fric);
  const shownIds = new Set(shown.map((match) => match.o.id));
  const checkDealbreakers = out.every(
    ({ profile, reason }) => Boolean(reason) && !shownIds.has(profile.id)
  );
  const checkScores = shown.every((r) => r.score >= 0 && r.score <= 100);

  return (
    <main className="page-shell">
      <div className="wrap">
        <div className="page-head">
          <div>
            <h1>Your matches</h1>
            <p className="dim" style={{ marginTop: 6 }}>
              People who fit how you live, best first. Like saves a profile and sends a match request;
              chat opens after a mutual like.
            </p>
          </div>
          <div className="row-wrap">
            <button
              type="button"
              className={`chip${feedMode === "deck" ? " active" : ""}`}
              aria-pressed={feedMode === "deck"}
              onClick={() => setFeedMode("deck")}
            >
              Discover ({remainingDeck.length})
            </button>
            <button
              type="button"
              className={`chip${feedMode === "all" ? " active" : ""}`}
              aria-pressed={feedMode === "all"}
              onClick={() => setFeedMode("all")}
            >
              All matches ({shown.length})
            </button>
            <button
              type="button"
              className={`chip${feedMode === "saved" ? " active" : ""}`}
              aria-pressed={feedMode === "saved"}
              onClick={() => setFeedMode("saved")}
            >
              <BookmarkIcon size={14} />
              Saved for later ({state.savedIds.length})
            </button>
            <button
              type="button"
              className="btn subtle small tablet-toggle"
              onClick={() => setShowFiltersMobile((v) => !v)}
            >
              {showFiltersMobile ? "Hide preferences" : "Edit preferences"}
            </button>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row between">
            <b>Live profiles from other members</b>
            <span className="num" style={{ color: "var(--lamp-ink)" }}>{publicUsers.length}</span>
          </div>
          <p className="dim sm" style={{ marginTop: 4 }}>
            {!firebaseReady
              ? "Firebase is not configured for this deployment."
              : !firestoreEnabled
                ? "Shared profiles are off. Enable Firestore for local testing."
                : publicUsers.length === 0
                  ? "No other visible member profiles have synced yet. Each member must finish onboarding and keep their profile visible."
                  : "These profiles are synced from member accounts. Use All matches or broaden your city/preferences to find them."}
          </p>
        </div>

        <div className="split-layout">
          {/* Left Preferences & Transparency Sidebar */}
          <aside className={showFiltersMobile ? "" : "discover-aside-collapsed"}>
            <div className="card">
              <div className="row between" style={{ marginBottom: 8 }}>
                <h3>Edit preferences</h3>
                <span className="num dim sm">{p.city}</span>
              </div>

              <label className="f" htmlFor="disc-city">
                City
              </label>
              <select
                id="disc-city"
                value={p.city}
                onChange={(e) => {
                  const nextCity = e.target.value;
                  updateProfile((prev) => ({
                    ...prev,
                    city: nextCity,
                    locs: LOCATIONS[nextCity] ? [LOCATIONS[nextCity][0]] : [],
                  }));
                }}
              >
                {[...ALL_CITIES, "Any city"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <label className="f" htmlFor="disc-area">
                Preferred area
              </label>
              <select
                id="disc-area"
                value={p.locs[0] || "Anywhere"}
                onChange={(e) =>
                  updateProfile((prev) => ({
                    ...prev,
                    locs: e.target.value === "Anywhere" ? [] : [e.target.value],
                  }))
                }
              >
                {cityAreas.length ? (
                  cityAreas.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))
                ) : (
                  <option value="Anywhere">Anywhere</option>
                )}
              </select>

              <label className="f" htmlFor="disc-gender">
                Gender
              </label>
              <select
                id="disc-gender"
                value={p.gender}
                onChange={(e) => {
                  const g = e.target.value as Gender;
                  updateProfile((prev) => ({
                    ...prev,
                    gender: g,
                    womenOnly: g === "Woman" ? prev.womenOnly : false,
                  }));
                }}
              >
                <option value="Woman">Woman</option>
                <option value="Man">Man</option>
                <option value="Non-binary">Non-binary</option>
              </select>

              {p.gender === "Woman" && (
                <label className="consent">
                  <input
                    type="checkbox"
                    checked={p.womenOnly}
                    onChange={(e) =>
                      updateProfile((prev) => ({ ...prev, womenOnly: e.target.checked }))
                    }
                  />
                  <span>Women-only matching</span>
                </label>
              )}

              <label className="f">
                Bedtime{" "}
                <span className="num" style={{ float: "right", color: "var(--lamp-ink)" }}>
                  {formatHour(p.ls.sb)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={23.5}
                  step={0.5}
                  value={p.ls.sb}
                  onChange={(e) =>
                    updateProfile((prev) => ({
                      ...prev,
                      ls: { ...prev.ls, sb: Number(e.target.value) },
                    }))
                  }
                />
              </label>

              <label className="f">
                Wake up{" "}
                <span className="num" style={{ float: "right", color: "var(--lamp-ink)" }}>
                  {formatHour(p.ls.sw)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={23.5}
                  step={0.5}
                  value={p.ls.sw}
                  onChange={(e) =>
                    updateProfile((prev) => ({
                      ...prev,
                      ls: { ...prev.ls, sw: Number(e.target.value) },
                    }))
                  }
                />
              </label>

              <label className="f">
                Tidiness (5 = spotless){" "}
                <span className="num" style={{ float: "right", color: "var(--lamp-ink)" }}>
                  {p.ls.clean}/5
                </span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={p.ls.clean}
                  onChange={(e) =>
                    updateProfile((prev) => ({
                      ...prev,
                      ls: { ...prev.ls, clean: Number(e.target.value) },
                    }))
                  }
                />
              </label>

              <label className="f">
                Budget max{" "}
                <span className="num" style={{ float: "right", color: "var(--lamp-ink)" }}>
                  {formatInr(p.b[1])}
                </span>
                <input
                  type="range"
                  min={3000}
                  max={60000}
                  step={1000}
                  value={p.b[1]}
                  onChange={(e) => {
                    const max = Number(e.target.value);
                    updateProfile((prev) => ({
                      ...prev,
                      b: [Math.min(prev.b[0], max), max],
                    }));
                  }}
                />
              </label>

              <details style={{ marginTop: 14 }}>
                <summary className="dim sm" style={{ cursor: "pointer", padding: "8px 0" }}>
                  More options: habits & dealbreakers ({p.db.length}/5)
                </summary>

                <label className="f">Work style</label>
                <select
                  value={p.ls.work}
                  onChange={(e) =>
                    updateProfile((prev) => ({
                      ...prev,
                      ls: { ...prev.ls, work: e.target.value as UserProfile["ls"]["work"] },
                    }))
                  }
                >
                  <option value="WFH">WFH</option>
                  <option value="Office">Office</option>
                  <option value="Hybrid">Hybrid</option>
                </select>

                <label className="f">Smoking</label>
                <select
                  value={p.ls.smk}
                  onChange={(e) =>
                    updateProfile((prev) => ({
                      ...prev,
                      ls: { ...prev.ls, smk: e.target.value as UserProfile["ls"]["smk"] },
                    }))
                  }
                >
                  <option value="Never">Never</option>
                  <option value="Outside only">Outside only</option>
                  <option value="Yes">Yes</option>
                </select>

                <label className="f">Food</label>
                <select
                  value={p.ls.food}
                  onChange={(e) =>
                    updateProfile((prev) => ({
                      ...prev,
                      ls: { ...prev.ls, food: e.target.value as UserProfile["ls"]["food"] },
                    }))
                  }
                >
                  <option value="Veg">Veg</option>
                  <option value="Non-veg">Non-veg</option>
                  <option value="Eggetarian">Eggetarian</option>
                </select>

                <div className="row between" style={{ marginTop: 14 }}>
                  <span className="dim sm">Dealbreakers (max 5)</span>
                  <span className="num sm" style={{ color: "var(--lamp-ink)" }}>
                    {p.db.length} / 5
                  </span>
                </div>
                <div className="row-wrap" style={{ marginTop: 8 }}>
                  {DEALBREAKER_OPTIONS.map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      className="chip"
                      style={{ minHeight: 36, fontSize: 13 }}
                      aria-checked={p.db.includes(k as DealbreakerKey)}
                      onClick={() => toggleDealbreaker(k)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </details>
            </div>

            <details className="card" style={{ marginTop: 16 }}>
              <summary className="dim" style={{ cursor: "pointer", fontWeight: 600 }}>
                Behind the scenes ({out.length} filtered out)
              </summary>
              <p className="num dim sm" style={{ marginTop: 10 }}>
                {publicUsers.length + (includeDemoProfiles ? SEED_PROFILES.length : 0)} profiles → {inCity} in {p.city} → {out.length} filtered out → {shown.length} eligible
              </p>
              <div style={{ marginTop: 10 }}>
                {out.length === 0 ? (
                  <p className="dim sm">Nobody filtered out.</p>
                ) : (
                  out.map((item) => (
                    <div
                      key={item.profile.id}
                      className="sm dim"
                      style={{ padding: "6px 0", borderBottom: "1px solid var(--line)" }}
                    >
                      <b style={{ color: "var(--text)" }}>{item.profile.name}</b> · {item.reason}
                    </div>
                  ))
                )}
              </div>
              <p className="sm" style={{ marginTop: 12 }}>
                Self-checks:{" "}
                <span className={checkSharedAndFric ? "ok" : "bad"}>
                  shared + friction {checkSharedAndFric ? "✓" : "✗"}
                </span>{" "}
                ·{" "}
                <span className={checkDealbreakers ? "ok" : "bad"}>
                  dealbreakers {checkDealbreakers ? "✓" : "✗"}
                </span>{" "}
                ·{" "}
                <span className={checkScores ? "ok" : "bad"}>
                  0–100 scores {checkScores ? "✓" : "✗"}
                </span>
              </p>
              <p className="dim sm" style={{ marginTop: 8 }}>
                Weights: sleep 20, cleanliness 20, smoking/drinking/pets 15, guests/noise 15, budget 15, location 10, other 5.
              </p>
            </details>
          </aside>

          {/* Main Feed Area */}
          <div>
            {feedMode === "deck" ? (
              <div style={{ maxWidth: 520, margin: "0 auto" }}>
                {!currentCard ? (
                  <div className="card lg" style={{ textAlign: "center", padding: "36px 24px" }}>
                    {dailyTen.length === 0 ? (
                      <>
                        <h3>Nobody matches yet</h3>
                        <p className="dim" style={{ marginTop: 8 }}>
                          Your dealbreakers are strict (good for you!). Try removing one or picking “Any city”.
                        </p>
                      </>
                    ) : (
                      <>
                        <h3>That’s today’s picks</h3>
                        <p className="dim" style={{ marginTop: 8 }}>
                          You’ve liked {state.likedIds.length} and saved {state.savedIds.length}. Come back tomorrow for 10 new people, or browse everyone now.
                        </p>
                        <div className="row-wrap" style={{ justifyContent: "center", marginTop: 18 }}>
                          <button type="button" className="btn" onClick={() => setFeedMode("all")}>
                            See all matches ({shown.length})
                          </button>
                          <button type="button" className="btn ghost" onClick={resetSwipes}>
                            Reset demo deck
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="row between sm dim" style={{ marginBottom: 10 }}>
                      <span className="num">
                        {dailyTen.length - remainingDeck.length + 1} of {dailyTen.length} daily picks
                      </span>
                      <span>Drag card or use arrow keys</span>
                    </div>

                    <div style={{ position: "relative" }}>
                      {nextCard && (
                        <div
                          style={{
                            position: "absolute",
                            inset: "10px 10px -8px",
                            background: "var(--surface-2)",
                            border: "1px solid var(--line)",
                            borderRadius: "4px 28px 4px 28px",
                            zIndex: 0,
                          }}
                        />
                      )}

                      <article
                        className="card lg"
                        tabIndex={0}
                        aria-label={`${currentCard.o.name}, ${currentCard.score} percent match. Tap for breakdown.`}
                        style={{
                          position: "relative",
                          zIndex: 1,
                          padding: 0,
                          overflow: "hidden",
                          cursor: isDragging ? "grabbing" : "grab",
                          touchAction: "none",
                          userSelect: "none",
                          transform: `translate(${dragOffset.x}px, ${dragOffset.y}px) rotate(${dragOffset.x / 20}deg)`,
                          transition: isDragging ? "none" : "transform 0.2s ease",
                          borderColor: stamp ? stamp.color : "var(--line)",
                        }}
                        onPointerDown={(e) => {
                          dragStart.current = { x: e.clientX, y: e.clientY, moved: false };
                          setIsDragging(true);
                          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                        }}
                        onPointerMove={(e) => {
                          if (!isDragging) return;
                          const dx = e.clientX - dragStart.current.x;
                          const dy = e.clientY - dragStart.current.y;
                          if (Math.abs(dx) + Math.abs(dy) > 8) dragStart.current.moved = true;
                          setDragOffset({ x: dx, y: dy });
                        }}
                        onPointerUp={() => {
                          if (!isDragging) return;
                          setIsDragging(false);
                          const { x, y } = dragOffset;
                          setDragOffset({ x: 0, y: 0 });
                          if (x > 100) swipeProfile(currentCard.o, currentCard.score, "like");
                          else if (x < -100) swipeProfile(currentCard.o, currentCard.score, "pass");
                          else if (y < -100) swipeProfile(currentCard.o, currentCard.score, "save");
                          else if (!dragStart.current.moved) {
                            if (tapTimer.current) {
                              clearTimeout(tapTimer.current);
                              tapTimer.current = null;
                              swipeProfile(currentCard.o, currentCard.score, "save");
                            } else {
                              tapTimer.current = setTimeout(() => {
                                tapTimer.current = null;
                                setSelectedMatch(currentCard);
                              }, 220);
                            }
                          }
                        }}
                      >
                        {stamp && (
                          <div
                            style={{
                              position: "absolute",
                              top: 18,
                              left: 18,
                              zIndex: 4,
                              fontFamily: "var(--f-head)",
                              fontWeight: 700,
                              fontSize: 24,
                              letterSpacing: "0.06em",
                              border: `3px solid ${stamp.color}`,
                              color: stamp.color,
                              borderRadius: 8,
                              padding: "2px 12px",
                              transform: "rotate(-8deg)",
                              background: "rgba(12,11,10,0.65)",
                              pointerEvents: "none",
                            }}
                          >
                            {stamp.text}
                          </div>
                        )}

                        <div
                          className="photo-gradient"
                          style={{
                            minHeight: 240,
                            position: "relative",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            overflow: "hidden",
                          }}
                        >
                          {currentCard.o.photo ? (
                            <img
                              src={currentCard.o.photo}
                              alt={currentCard.o.name}
                              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              style={{
                                fontFamily: "var(--f-head)",
                                fontWeight: 700,
                                fontSize: 120,
                                color: "rgba(var(--lamp-rgb), 0.35)",
                              }}
                            >
                              {currentCard.o.name[0]}
                            </span>
                          )}

                          {currentCard.o.isRealUser && currentCard.o.uid && incomingLikeUids.includes(currentCard.o.uid) && (
                            <span
                              className="overlay-pill sm"
                              style={{ position: "absolute", top: 14, left: 14, color: "var(--match)", fontWeight: 600 }}
                            >
                              Liked you
                            </span>
                          )}

                          <div
                            className="overlay-pill"
                            style={{
                              position: "absolute",
                              top: 14,
                              right: 14,
                            }}
                          >
                            <CompatibilityRings score={currentCard.score} width={58} showScore />
                          </div>
                        </div>

                        <div style={{ padding: 20 }}>
                          <div className="row between">
                            <div>
                              <h2 style={{ fontSize: 24 }}>
                                {currentCard.o.name}, {currentCard.o.age}
                              </h2>
                              <div className="dim sm" style={{ marginTop: 2 }}>
                                {currentCard.o.job} · {currentCard.o.locs[0]}, {currentCard.o.city}
                              </div>
                            </div>
                            <VerificationBadge
                              label="Verified"
                              tip="Profile verified in early-access cohort."
                            />
                          </div>

                          <div className="row-wrap" style={{ marginTop: 12 }}>
                            {currentCard.shared.map((s) => (
                              <span key={s} className="chip good">
                                {s}
                              </span>
                            ))}
                          </div>

                          <p className="fric">{currentCard.fric}</p>

                          <p className="dim sm" style={{ marginTop: 10 }}>
                            Swipe right to like and save for later, left to pass, or double-tap to save.
                            Tap once for the full breakdown.
                          </p>
                        </div>
                      </article>
                    </div>

                    <div className="row" style={{ gap: 10, marginTop: 16 }}>
                      <button
                        type="button"
                        className="btn ghost"
                        style={{ flex: 1 }}
                        onClick={() => swipeProfile(currentCard.o, currentCard.score, "pass")}
                      >
                        <CloseIcon size={15} />
                        Pass
                      </button>
                      <button
                        type="button"
                        className="btn subtle"
                        style={{ flex: 1 }}
                        onClick={() => openChat(currentCard.o, currentCard.score)}
                      >
                        <ChatIcon size={15} />
                        Chat
                      </button>
                      <button
                        type="button"
                        className="btn"
                        style={{ flex: 1 }}
                        onClick={() => swipeProfile(currentCard.o, currentCard.score, "like")}
                      >
                        <HeartIcon size={15} />
                        Like
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                {(feedMode === "saved" ? savedMatches : unpassedMatches).length === 0 ? (
                  <div className="card">
                    <b>
                      {feedMode === "saved"
                        ? "No saved matches yet."
                        : "Nobody left."}
                    </b>
                    <p className="dim" style={{ marginTop: 6 }}>
                      {feedMode === "saved"
                        ? "Like a profile to save it here for later."
                        : "Your dealbreakers are strict (good for you!). Try removing one or choosing “Any city”."}
                    </p>
                  </div>
                ) : (
                  <div className="grid g2">
                    {(feedMode === "saved" ? savedMatches : unpassedMatches).map((r) => (
                      <article
                        key={r.o.id}
                        className="card clickable"
                        tabIndex={0}
                        onClick={() => setSelectedMatch(r)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && e.target === e.currentTarget) {
                            setSelectedMatch(r);
                          }
                        }}
                      >
                        <div className="row between" style={{ alignItems: "flex-start" }}>
                          <div>
                            <h3 style={{ fontSize: 19 }}>
                              {r.o.name}, {r.o.age}
                            </h3>
                            <div className="dim sm">
                              {r.o.job} · {r.o.locs[0]}, {r.o.city}
                            </div>
                          </div>
                          <CompatibilityRings score={r.score} width={54} showScore />
                        </div>
                        <div className="row-wrap" style={{ marginTop: 12 }}>
                          {r.shared.map((s) => (
                            <span key={s} className="chip good">
                              {s}
                            </span>
                          ))}
                        </div>
                        <p className="fric">{r.fric}</p>
                        <div className="row" style={{ gap: 8, marginTop: 12 }}>
                          <button
                            type="button"
                            className="btn ghost small"
                            style={{ flex: 1 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              swipeProfile(r.o, r.score, "pass");
                            }}
                          >
                            <CloseIcon size={14} />
                            Pass
                          </button>
                          <button
                            type="button"
                            className="btn subtle small"
                            style={{ flex: 1 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              openChat(r.o, r.score);
                            }}
                          >
                            <ChatIcon size={14} />
                            Chat
                          </button>
                          <button
                            type="button"
                            className="btn small"
                            style={{ flex: 1 }}
                            aria-pressed={state.savedIds.includes(r.o.id)}
                            onClick={(e) => {
                              e.stopPropagation();
                              swipeProfile(r.o, r.score, "like");
                            }}
                          >
                            <HeartIcon size={14} />
                            {state.savedIds.includes(r.o.id) ? "Saved" : "Like"}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Match Breakdown Modal */}
      {selectedMatch && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Match breakdown"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedMatch(null);
          }}
        >
          <div className="modal-panel">
            <div className="row between">
              <div>
                <h2>
                  {selectedMatch.o.name}, {selectedMatch.o.age}
                </h2>
                <div className="dim sm">
                  {selectedMatch.o.job} · {selectedMatch.o.locs[0]}, {selectedMatch.o.city}
                </div>
              </div>
              <button
                type="button"
                className="btn subtle small"
                onClick={() => setSelectedMatch(null)}
              >
                Close
              </button>
            </div>

            <div className="row" style={{ gap: 18, marginTop: 16 }}>
              <CompatibilityRings score={selectedMatch.score} width={110} />
              <div className="num" style={{ fontSize: 42, color: "var(--lamp-ink)" }}>
                {selectedMatch.score}
                <small style={{ fontSize: 16, color: "var(--dim)" }}>/100</small>
              </div>
            </div>

            <div className="eyebrow">What you share</div>
            <div className="row-wrap">
              {selectedMatch.shared.map((s) => (
                <span key={s} className="chip good">
                  {s}
                </span>
              ))}
            </div>

            <div className="eyebrow">Honest friction</div>
            <p className="fric" style={{ marginTop: 0 }}>
              {selectedMatch.fric}
            </p>

            <div className="eyebrow">Sleep overlap</div>
            <div className="card" style={{ background: "var(--surface-2)", padding: 14 }}>
              <SleepDial
                bedtime={criteria.sb}
                waketime={criteria.sw}
                otherBedtime={selectedMatch.o.sb}
                otherWaketime={selectedMatch.o.sw}
                otherName={selectedMatch.o.name}
                interactive={false}
                size={180}
              />
            </div>

            <div className="eyebrow">Every category</div>
            <div>
              {selectedMatch.breakdown.map((b) => {
                const pct = Math.round(b.sim * 100);
                const barColor =
                  b.sim >= 0.8 ? "var(--match)" : b.sim < 0.5 ? "var(--friction)" : "var(--lamp)";
                return (
                  <div
                    key={b.key}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "96px 1fr 34px",
                      gap: 10,
                      alignItems: "center",
                      padding: "5px 0",
                      fontSize: 14,
                    }}
                  >
                    <span>{b.label}</span>
                    <div style={{ height: 6, background: "var(--surface-2)", borderRadius: 3 }}>
                      <i
                        style={{
                          display: "block",
                          height: "100%",
                          width: `${pct}%`,
                          background: barColor,
                          borderRadius: 3,
                        }}
                      />
                    </div>
                    <b className="num" style={{ textAlign: "right" }}>
                      {pct}
                    </b>
                  </div>
                );
              })}
            </div>

            <p className="dim sm" style={{ marginTop: 16 }}>
              Liking also saves this profile for later. Chat is available after a mutual like.
            </p>
            <div className="row" style={{ gap: 10, marginTop: 20 }}>
              <button
                type="button"
                className="btn ghost"
                style={{ flex: 1 }}
                onClick={() => {
                  swipeProfile(selectedMatch.o, selectedMatch.score, "pass");
                  setSelectedMatch(null);
                }}
              >
                Pass
              </button>
              <button
                type="button"
                className="btn subtle"
                style={{ flex: 1 }}
                onClick={() => {
                  openChat(selectedMatch.o, selectedMatch.score);
                  setSelectedMatch(null);
                }}
              >
                <ChatIcon size={15} />
                Chat
              </button>
              <button
                type="button"
                className="btn"
                style={{ flex: 1 }}
                onClick={() => {
                  swipeProfile(selectedMatch.o, selectedMatch.score, "like");
                  setSelectedMatch(null);
                }}
              >
                Like
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense fallback={<main className="page-shell"><div className="wrap"><p className="dim">Loading matches…</p></div></main>}>
      <DiscoverContent />
    </Suspense>
  );
}
