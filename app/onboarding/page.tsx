"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import LampIcon from "@/components/ui/LampIcon";
import SleepDial from "@/components/ui/SleepDial";
import {
  ALL_CITIES,
  CLEAN_LABELS,
  DEALBREAKER_LABELS,
  DEALBREAKER_OPTIONS,
  type DealbreakerKey,
  formatHour,
  formatInr,
  type Gender,
  LOCATIONS,
  type UserProfile,
} from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

type ChoiceOption = string | [string, string];

interface ChoiceStep {
  kind: "choice";
  id: string;
  q: string;
  sub: string;
  opts: ChoiceOption[];
}

type StepDef =
  | { kind: "special"; id: "role" | "basics" | "budget" | "sleep" | "dealbreakers" | "done" }
  | ChoiceStep;

const STEPS: StepDef[] = [
  {
    kind: "choice",
    id: "role",
    q: "What’s your situation?",
    sub: "So we show you the right people.",
    opts: [
      ["has_flat", "I have a flat, need a flatmate"],
      ["no_flat", "I need a flatmate and a flat"],
      ["group", "We’re 2 to 3 friends, need one more"],
    ],
  },
  { kind: "special", id: "basics" },
  { kind: "special", id: "budget" },
  { kind: "special", id: "sleep" },
  {
    kind: "choice",
    id: "work",
    q: "Where does the work happen?",
    sub: "Your flatmate will hear every call.",
    opts: ["WFH", "Office", "Hybrid"],
  },
  {
    kind: "choice",
    id: "clean",
    q: "How clean are you, honestly?",
    sub: "No judgment. Some judgment.",
    opts: CLEAN_LABELS,
  },
  {
    kind: "choice",
    id: "cooking",
    q: "Do you cook?",
    sub: "",
    opts: ["Every day", "Sometimes", "Maximum Swiggy"],
  },
  {
    kind: "choice",
    id: "smk",
    q: "Smoking?",
    sub: "",
    opts: ["Never", "Outside only", "Yes"],
  },
  {
    kind: "choice",
    id: "drk",
    q: "Drinking?",
    sub: "",
    opts: ["Never", "Socially", "Often"],
  },
  {
    kind: "choice",
    id: "pet",
    q: "Pets?",
    sub: "",
    opts: ["Have a pet", "Okay with pets", "Allergic"],
  },
  {
    kind: "choice",
    id: "gst",
    q: "Guests and parties?",
    sub: "",
    opts: ["Rarely", "Sometimes", "Open-door policy"],
  },
  {
    kind: "choice",
    id: "noi",
    q: "Noise tolerance?",
    sub: "",
    opts: ["Library mode", "Normal", "Speaker enthusiast"],
  },
  {
    kind: "choice",
    id: "food",
    q: "Food preference?",
    sub: "",
    opts: ["Veg", "Non-veg", "Eggetarian"],
  },
  {
    kind: "choice",
    id: "exp",
    q: "Shared expenses?",
    sub: "",
    opts: ["Split everything", "Separate groceries"],
  },
  { kind: "special", id: "dealbreakers" },
  { kind: "special", id: "done" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { state, user, completeOnboarding, showToast } = useNestMate();

  const [stepIdx, setStepIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const autoAdvanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [draft, setDraft] = useState<{
    role: string;
    name: string;
    age: string;
    city: string;
    gender: Gender | "";
    womenOnly: boolean;
    budget: [number, number];
    sb: number;
    sw: number;
    work: UserProfile["ls"]["work"] | "";
    cleanLabel: string;
    cooking: string;
    smk: UserProfile["ls"]["smk"] | "";
    drk: UserProfile["ls"]["drk"] | "";
    pet: UserProfile["ls"]["pet"] | "";
    gst: UserProfile["ls"]["gst"] | "";
    noi: UserProfile["ls"]["noi"] | "";
    food: UserProfile["ls"]["food"] | "";
    exp: UserProfile["ls"]["exp"] | "";
    db: DealbreakerKey[];
    consent: boolean;
  }>(() => ({
    role: state.profile.role || "",
    name: user?.displayName || state.profile.name || "",
    age: state.profile.age ? String(state.profile.age) : "25",
    city: state.profile.city || "Bengaluru",
    gender: state.profile.gender || "Woman",
    womenOnly: state.profile.womenOnly,
    budget: state.profile.b,
    sb: state.profile.ls.sb,
    sw: state.profile.ls.sw,
    work: state.profile.ls.work,
    cleanLabel: CLEAN_LABELS[(state.profile.ls.clean || 3) - 1] || "Tidy, mostly",
    cooking: state.profile.ls.cooking || "Sometimes",
    smk: state.profile.ls.smk,
    drk: state.profile.ls.drk,
    pet: state.profile.ls.pet,
    gst: state.profile.ls.gst,
    noi: state.profile.ls.noi,
    food: state.profile.ls.food,
    exp: state.profile.ls.exp,
    db: state.profile.db || [],
    consent: false,
  }));

  useEffect(() => {
    const t = setInterval(() => {
      if (STEPS[stepIdx]?.id !== "done") {
        setElapsedSec((s) => s + 1);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [stepIdx]);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    };
  }, []);

  const step = STEPS[stepIdx];
  const pct = Math.round((stepIdx / (STEPS.length - 1)) * 100);
  const timerStr = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, "0")}`;

  const canContinue = useMemo(() => {
    if (step.id === "basics") {
      const ag = Number(draft.age);
      return draft.name.trim().length > 0 && ag >= 18 && ag <= 60 && !!draft.city && !!draft.gender && draft.consent;
    }
    if (step.id === "budget" || step.id === "sleep" || step.id === "dealbreakers" || step.id === "done") {
      return true;
    }
    if (step.id === "clean") return !!draft.cleanLabel;
    return !!(draft as Record<string, unknown>)[step.id];
  }, [draft, step]);

  const setChoice = (id: string, val: string) => {
    setDraft((prev) => ({
      ...prev,
      [id === "clean" ? "cleanLabel" : id]: val,
    }));
    if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
    autoAdvanceTimer.current = setTimeout(() => {
      setStepIdx((cur) => (cur === stepIdx && cur < STEPS.length - 1 ? cur + 1 : cur));
    }, 320);
  };

  const finishAndSave = (destination: "/discover" | "/dashboard") => {
    const cleanScore = Math.max(1, CLEAN_LABELS.indexOf(draft.cleanLabel) + 1);
    const cityAreas = LOCATIONS[draft.city] || [];
    const nextProfile: UserProfile = {
      ...state.profile,
      name: draft.name.trim().slice(0, 30) || "New user",
      age: Math.min(60, Math.max(18, Number(draft.age) || 25)),
      gender: (draft.gender || "Woman") as Gender,
      role: draft.role || "no_flat",
      who: draft.role === "group" ? "2 to 3 friends together" : "Just me",
      city: draft.city || "Bengaluru",
      locs:
        state.profile.city === draft.city && state.profile.locs.length
          ? state.profile.locs
          : cityAreas.slice(0, 1),
      b: draft.budget,
      womenOnly: draft.gender === "Woman" ? draft.womenOnly : false,
      ls: {
        ...state.profile.ls,
        sb: draft.sb,
        sw: draft.sw,
        work: (draft.work || "Hybrid") as UserProfile["ls"]["work"],
        clean: cleanScore,
        cooking: draft.cooking || "Sometimes",
        smk: (draft.smk || "Never") as UserProfile["ls"]["smk"],
        drk: (draft.drk || "Socially") as UserProfile["ls"]["drk"],
        pet: (draft.pet || "Okay with pets") as UserProfile["ls"]["pet"],
        gst: (draft.gst || "Sometimes") as UserProfile["ls"]["gst"],
        noi: (draft.noi || "Normal") as UserProfile["ls"]["noi"],
        food: (draft.food || "Veg") as UserProfile["ls"]["food"],
        exp: (draft.exp || "Split everything") as UserProfile["ls"]["exp"],
      },
      db: draft.db,
    };
    completeOnboarding(nextProfile);
    showToast("Lifestyle fingerprint saved!");
    router.push(destination);
  };

  const statusMsg =
    pct < 30 ? "Warming up" : pct < 60 ? "Nice, keep going" : pct < 90 ? "Almost there" : "Last one";

  return (
    <main className="page-shell">
      <div className="wrap" style={{ maxWidth: 660 }}>
        <div className="card lg">
          {/* Lamp Progress Header */}
          <div className="row gap" style={{ marginBottom: 8 }}>
            <LampIcon size={28} glow={0.1 + pct / 110} />
            <div className="meter" style={{ flex: 1 }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${pct}%` }} />
            </div>
            <span className="num dim sm">{timerStr}</span>
          </div>

          {step.id !== "done" && (
            <p className="dim sm" style={{ marginBottom: 18 }}>
              Step {stepIdx + 1} of {STEPS.length - 1} · {statusMsg}
            </p>
          )}

          {step.id === "basics" && (
            <div>
              <h2>The basics</h2>
              <p className="dim" style={{ marginTop: 4 }}>
                Just enough for people to say hi.
              </p>

              <label className="f" htmlFor="onb-name">
                First name
              </label>
              <input
                id="onb-name"
                type="text"
                maxLength={30}
                value={draft.name}
                onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Riya"
              />

              <div className="grid g2" style={{ gap: 14 }}>
                <div>
                  <label className="f" htmlFor="onb-age">
                    Age{" "}
                    {draft.age && (Number(draft.age) < 18 || Number(draft.age) > 60) && (
                      <span className="bad">· must be 18 to 60</span>
                    )}
                  </label>
                  <input
                    id="onb-age"
                    type="number"
                    min={18}
                    max={60}
                    value={draft.age}
                    onChange={(e) => setDraft((p) => ({ ...p, age: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="f" htmlFor="onb-city">
                    City
                  </label>
                  <select
                    id="onb-city"
                    value={draft.city}
                    onChange={(e) => setDraft((p) => ({ ...p, city: e.target.value }))}
                  >
                    {ALL_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="f">Gender</label>
              <div className="row-wrap" role="radiogroup" aria-label="Gender" style={{ marginTop: 8 }}>
                {(["Woman", "Man", "Non-binary"] as Gender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className="chip"
                    role="radio"
                    aria-checked={draft.gender === g}
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        gender: g,
                        womenOnly: g === "Woman" ? p.womenOnly : false,
                      }))
                    }
                  >
                    {g}
                  </button>
                ))}
              </div>

              {draft.gender === "Woman" && (
                <label className="consent">
                  <input
                    type="checkbox"
                    checked={draft.womenOnly}
                    onChange={(e) => setDraft((p) => ({ ...p, womenOnly: e.target.checked }))}
                  />
                  <span>Women-only matching: only show profiles that list their gender as woman. Profiles aren’t identity-verified.</span>
                </label>
              )}

              <label className="consent">
                <input
                  type="checkbox"
                  checked={draft.consent}
                  onChange={(e) => setDraft((p) => ({ ...p, consent: e.target.checked }))}
                />
                <span>
                  I agree to NestMate processing my lifestyle preferences to find matches (DPDP Act 2023). I can export or delete my saved NestMate data anytime.
                </span>
              </label>
            </div>
          )}

          {step.id === "budget" && (
            <div>
              <h2>Monthly rent budget</h2>
              <p className="dim" style={{ marginTop: 4 }}>
                Your share, per month.
              </p>
              <div
                className="num"
                style={{ fontSize: "clamp(26px, 5vw, 36px)", color: "var(--lamp-ink)", textAlign: "center", margin: "20px 0 12px" }}
              >
                {formatInr(draft.budget[0])} – {formatInr(draft.budget[1])}
              </div>

              <div className="row-wrap" style={{ justifyContent: "center", marginBottom: 16 }}>
                {[
                  [3000, 10000, "Under ₹10k"],
                  [10000, 20000, "₹10k to ₹20k"],
                  [20000, 35000, "₹20k to ₹35k"],
                  [35000, 60000, "₹35k and up"],
                ].map(([a, b, label]) => (
                  <button
                    key={String(label)}
                    type="button"
                    className="chip"
                    aria-pressed={draft.budget[0] === a && draft.budget[1] === b}
                    onClick={() => setDraft((p) => ({ ...p, budget: [Number(a), Number(b)] }))}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="f" htmlFor="onb-b0">
                Minimum ({formatInr(draft.budget[0])})
              </label>
              <input
                id="onb-b0"
                type="range"
                min={3000}
                max={60000}
                step={1000}
                value={draft.budget[0]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setDraft((p) => ({ ...p, budget: [Math.min(v, p.budget[1]), p.budget[1]] }));
                }}
              />

              <label className="f" htmlFor="onb-b1">
                Maximum ({formatInr(draft.budget[1])})
              </label>
              <input
                id="onb-b1"
                type="range"
                min={3000}
                max={60000}
                step={1000}
                value={draft.budget[1]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setDraft((p) => ({ ...p, budget: [p.budget[0], Math.max(v, p.budget[0])] }));
                }}
              />
            </div>
          )}

          {step.id === "sleep" && (
            <div>
              <h2>Your sleep schedule</h2>
              <p className="dim" style={{ marginTop: 4, marginBottom: 18 }}>
                Drag the amber handles, or focus and use arrow keys. Amber is when you’re asleep.
              </p>
              <SleepDial
                bedtime={draft.sb}
                waketime={draft.sw}
                onChange={({ sb, sw }) => setDraft((p) => ({ ...p, sb, sw }))}
                size={290}
              />
            </div>
          )}

          {step.id === "dealbreakers" && (
            <div>
              <h2>Dealbreakers</h2>
              <p className="dim" style={{ marginTop: 4 }}>
                Pick up to 5. These are hard filters, not preferences: anyone matching them never shows up.
              </p>
              <p className="num" style={{ color: "var(--lamp-ink)", margin: "12px 0" }}>
                {draft.db.length} / 5
              </p>
              <div className="row-wrap">
                {DEALBREAKER_OPTIONS.map(([k, label]) => {
                  const on = draft.db.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      className="chip"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => {
                        setDraft((p) => {
                          if (on) return { ...p, db: p.db.filter((x) => x !== k) };
                          if (p.db.length >= 5) return p;
                          return { ...p, db: [...p.db, k] };
                        });
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step.kind === "choice" && (
            <div>
              <h2>{step.q}</h2>
              {step.sub && (
                <p className="dim" style={{ marginTop: 4 }}>
                  {step.sub}
                </p>
              )}
              <div
                className="row-wrap"
                role="radiogroup"
                aria-label={step.q}
                style={{ flexDirection: "column", alignItems: "stretch", marginTop: 16 }}
              >
                {step.opts.map((opt) => {
                  const [val, label] = Array.isArray(opt) ? opt : [opt, opt];
                  const currentVal =
                    step.id === "clean"
                      ? draft.cleanLabel
                      : (draft as Record<string, unknown>)[step.id];
                  return (
                    <button
                      key={val}
                      type="button"
                      className="chip col"
                      role="radio"
                      aria-checked={currentVal === val}
                      onClick={() => setChoice(step.id, val)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step.id === "done" && (
            <div>
              <h2>You’re in, {draft.name || "friend"}.</h2>
              <p className="dim" style={{ marginTop: 4 }}>
                Fingerprint ready. Save it to jump straight into your curated daily 10 matches.
              </p>

              <div className="card" style={{ background: "var(--surface-2)", marginTop: 18 }}>
                <div className="kv">
                  <span>Time taken (goal under 3:00)</span>
                  <b className={`num ${elapsedSec < 180 ? "ok" : "bad"}`}>{timerStr}</b>
                </div>
                <div className="kv">
                  <span className="dim">Name</span>
                  <b>
                    {draft.name}, {draft.age}
                  </b>
                </div>
                <div className="kv">
                  <span className="dim">City</span>
                  <b>
                    {draft.city}
                    {draft.womenOnly ? " · women-only" : ""}
                  </b>
                </div>
                <div className="kv">
                  <span className="dim">Budget</span>
                  <b className="num">
                    {formatInr(draft.budget[0])} – {formatInr(draft.budget[1])}
                  </b>
                </div>
                <div className="kv">
                  <span className="dim">Sleep</span>
                  <b className="num">
                    {formatHour(draft.sb)} → {formatHour(draft.sw)}
                  </b>
                </div>
                <div className="kv">
                  <span className="dim">Work / Cleanliness / Food</span>
                  <b>
                    {draft.work} · {draft.cleanLabel} · {draft.food}
                  </b>
                </div>
                <div className="kv">
                  <span className="dim">Dealbreakers</span>
                  <b>
                    {draft.db.length
                      ? draft.db.map((k) => DEALBREAKER_LABELS[k]).join(", ")
                      : "None"}
                  </b>
                </div>
              </div>

              <div className="row-wrap" style={{ marginTop: 20 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ flex: 1 }}
                  onClick={() => finishAndSave("/discover")}
                >
                  Save & open Discover
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => finishAndSave("/dashboard")}
                >
                  Go to Dashboard
                </button>
              </div>
            </div>
          )}

          {/* Footer controls */}
          {step.id !== "done" && (
            <div
              className="row between"
              style={{
                marginTop: 28,
                paddingTop: 18,
                borderTop: "1px solid var(--line)",
                gap: 12,
              }}
            >
              <button
                type="button"
                className="btn ghost"
                style={{ visibility: stepIdx > 0 ? "visible" : "hidden" }}
                onClick={() => {
                  if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
              >
                Back
              </button>
              <button
                type="button"
                className="btn"
                style={{ flex: 1, maxWidth: 260 }}
                disabled={!canContinue}
                onClick={() => {
                  if (autoAdvanceTimer.current) clearTimeout(autoAdvanceTimer.current);
                  setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
                }}
              >
                {step.id === "dealbreakers" && draft.db.length === 0
                  ? "Skip, none for me"
                  : "Continue"}
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
