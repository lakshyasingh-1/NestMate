"use client";

import { useState } from "react";
import {
  DEALBREAKER_LABELS,
  type DealbreakerKey,
  WALL_CATEGORIES,
  WALL_DEALBREAKER_MAP,
  WALL_TIPS,
} from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

export default function WallPage() {
  const { state, toggleDealbreaker, addStory, toggleUpvote, showToast } = useNestMate();
  const [cat, setCat] = useState("All");
  const [sort, setSort] = useState<"top" | "new">("top");
  const [text, setText] = useState("");
  const [categoryInput, setCategoryInput] = useState(WALL_CATEGORIES[0]);
  const [err, setErr] = useState("");

  const submitStory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length < 20) {
      setErr("Give us a bit more, at least 20 characters.");
      return;
    }
    if (/\d{6,}|@|https?:|www\./i.test(trimmed)) {
      setErr("No phone numbers, emails or links please. Stories stay anonymous.");
      return;
    }
    setErr("");
    addStory(trimmed, categoryInput);
    setText("");
    setCat("All");
  };

  const stories = process.env.NODE_ENV === "production"
    ? state.stories.filter((story) => story.mine)
    : state.stories;
  const visibleStories = stories
    .filter((s) => (cat === "All" || s.c === cat) && (s.s === "live" || s.mine))
    .sort((a, b) => {
      const aPend = a.mine && a.s === "pending" ? 1 : 0;
      const bPend = b.mine && b.s === "pending" ? 1 : 0;
      if (bPend !== aPend) return bPend - aPend;
      if (sort === "top") {
        const av = a.v + (state.upvotedStoryIds.includes(a.id) ? 1 : 0);
        const bv = b.v + (state.upvotedStoryIds.includes(b.id) ? 1 : 0);
        return bv - av;
      }
      return b.id - a.id;
    });

  return (
    <main className="page-shell">
      <div className="wrap">
        <div className="page-head">
          <div>
            <h1>Worst Flatmate Habit wall</h1>
            <p className="dim" style={{ marginTop: 4 }}>
              Share private notes about habits that make you wince. Public sharing and moderation are not connected yet.
            </p>
          </div>
        </div>

        <div className="split-layout">
          {/* Left: Dealbreakers + Post Anonymous Story */}
          <aside style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="card">
              <div className="row between" style={{ marginBottom: 10 }}>
                <h3>Your dealbreakers</h3>
                <span className="num sm" style={{ color: "var(--lamp-ink)" }}>
                  {state.profile.db.length} / 5
                </span>
              </div>
              <div className="row-wrap" aria-live="polite">
                {state.profile.db.length === 0 ? (
                  <span className="dim sm">None yet. Optimist.</span>
                ) : (
                  state.profile.db.map((k) => (
                    <button
                      key={k}
                      type="button"
                      className="chip"
                      aria-pressed="true"
                      aria-label={`Remove ${DEALBREAKER_LABELS[k]}`}
                      onClick={() => toggleDealbreaker(k)}
                    >
                      {DEALBREAKER_LABELS[k]} ×
                    </button>
                  ))
                )}
              </div>
            </div>

            <form className="card" onSubmit={submitStory}>
              <h3 style={{ marginBottom: 8 }}>Share yours</h3>
              <label className="f" htmlFor="wall-tx" style={{ marginTop: 0 }}>
                What did your flatmate do?
              </label>
              <textarea
                id="wall-tx"
                maxLength={200}
                value={text}
                placeholder="Keep it anonymous: no names, numbers or links."
                onChange={(e) => {
                  setText(e.target.value);
                  setErr("");
                }}
              />
              <div className="row between" style={{ marginTop: 6 }}>
                <span className="num dim sm">{text.length} / 200</span>
              </div>

              <label className="f" htmlFor="wall-cg">
                Habit type
              </label>
              <select
                id="wall-cg"
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value)}
              >
                {WALL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              {err && (
                <p className="bad sm" role="alert" style={{ marginTop: 8 }}>
                  {err}
                </p>
              )}

              <button type="submit" className="btn full" style={{ marginTop: 14 }}>
                Post anonymously
              </button>
            </form>
          </aside>

          {/* Right: Filter & Feed */}
          <div>
            <div className="row between" style={{ flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
              <div className="row-wrap" role="group" aria-label="Filter by habit">
                {["All", ...WALL_CATEGORIES].map((c) => (
                  <button
                    key={c}
                    type="button"
                    className="chip"
                    aria-pressed={cat === c}
                    onClick={() => setCat(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="row-wrap" role="group" aria-label="Sort">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={sort === "top"}
                  onClick={() => setSort("top")}
                >
                  Most upvoted
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={sort === "new"}
                  onClick={() => setSort("new")}
                >
                  Newest
                </button>
              </div>
            </div>

            {visibleStories.length === 0 ? (
              <div className="card">
                <b>Nothing here. Suspiciously peaceful.</b>
                <p className="dim" style={{ marginTop: 6 }}>
                  There are no private notes in this category yet. New notes are visible only to you.
                </p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {visibleStories.map((s) => {
                  const dbMap = WALL_DEALBREAKER_MAP[s.c];
                  const dbKey = dbMap?.[0] as DealbreakerKey | undefined;
                  const hasDb = dbKey ? state.profile.db.includes(dbKey) : false;
                  const upvoted = state.upvotedStoryIds.includes(s.id);
                  const votes = s.v + (upvoted ? 1 : 0);

                  return (
                    <article
                      key={s.id}
                      className={`card${s.s === "pending" ? " dashed" : ""}`}
                    >
                      <div className="row-wrap">
                        <span className="tag">{s.c}</span>
                        {s.mine && <span className="tag">Private draft</span>}
                      </div>

                      <p
                        style={{
                          fontFamily: "var(--f-head)",
                          fontWeight: 500,
                          fontSize: 19,
                          lineHeight: 1.35,
                          margin: "12px 0 14px",
                        }}
                      >
                        {s.t}
                      </p>

                      <div className="row-wrap">
                        <button
                          type="button"
                          disabled={s.mine || s.s === "pending"}
                          aria-pressed={upvoted}
                          onClick={() => toggleUpvote(s.id)}
                          style={{
                            minHeight: 42,
                            minWidth: 76,
                            padding: "0 14px",
                            borderRadius: 999,
                            border: `1px solid ${upvoted ? "var(--lamp-ink)" : "var(--line)"}`,
                            background: "var(--surface-2)",
                            color: upvoted ? "var(--lamp-ink)" : "var(--text)",
                            fontFamily: "var(--f-num)",
                            fontSize: 15,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          ▲ <span>{votes}</span>
                        </button>

                        {dbMap && dbKey && (
                          <button
                            type="button"
                            className="chip"
                            aria-pressed={hasDb}
                            onClick={() => toggleDealbreaker(dbKey)}
                          >
                            {hasDb
                              ? "On my dealbreakers"
                              : `Add “${dbMap[1]}” to dealbreakers`}
                          </button>
                        )}

                        <a
                          className="dim sm"
                          style={{ marginLeft: "auto", padding: "8px 6px" }}
                          target="_blank"
                          rel="noopener noreferrer"
                          href={`https://wa.me/?text=${encodeURIComponent(
                            `“${s.t}” — Worst Flatmate Habit, NestMate`
                          )}`}
                        >
                          Share
                        </a>
                        <button
                          type="button"
                          className="dim sm"
                          style={{
                            background: "none",
                            border: 0,
                            cursor: "pointer",
                            textDecoration: "underline",
                            padding: "8px 6px",
                          }}
                          onClick={() => showToast("Reporting isn't connected in this demo. Nothing was sent.")}
                        >
                          Report
                        </button>
                      </div>

                      {WALL_TIPS[s.c] && (
                        <p className="ok sm" style={{ marginTop: 10 }}>
                          {WALL_TIPS[s.c]}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
