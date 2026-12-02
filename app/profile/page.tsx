"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import CompatibilityRings from "@/components/ui/CompatibilityRings";
import VerificationBadge from "@/components/ui/VerificationBadge";
import {
  ALL_CITIES,
  BADGE_DEFS,
  CLEAN_LABELS,
  compressImageFile,
  formatHour,
  formatInr,
  type Gender,
  getProfileCompletion,
  HEALTH_TAGS,
  HEALTH_VIS,
  LANGUAGES,
  LOCATIONS,
  type UserProfile,
} from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

const BIO_PROMPTS = [
  "My best flatmate habit is…",
  "What drives me mad is…",
  "A typical weekend for me…",
  "My ideal flatmate is…",
];

const HOURS = [...Array(48)].map((_, i) => i / 2);

export default function ProfilePage() {
  const { state, updateProfile, showToast } = useNestMate();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<UserProfile>(state.profile);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<"card" | "full">("card");

  const activeProfile = editing ? draft : state.profile;
  const completion = useMemo(() => getProfileCompletion(activeProfile), [activeProfile]);

  const startEdit = () => {
    setDraft(JSON.parse(JSON.stringify(state.profile)));
    setEditing(true);
  };

  const saveEdit = () => {
    if (!draft.name.trim() || draft.age < 18 || draft.age > 60) {
      showToast("Add your name and an age from 18 to 60.");
      return;
    }
    if (draft.b[0] > draft.b[1]) {
      showToast("Minimum budget is above the maximum.");
      return;
    }
    updateProfile(() => draft);
    setEditing(false);
    showToast("Profile saved.");
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, 480);
      setDraft((prev) => ({ ...prev, photos: [...prev.photos, url].slice(0, 3) }));
    } catch {
      showToast("That file isn’t an image we can read.");
    }
    e.target.value = "";
  };

  return (
    <main className="page-shell">
      <div className="wrap" style={{ maxWidth: 880 }}>
        {!editing ? (
          <>
            <div className="page-head">
              <div>
                <h1>Your profile</h1>
                <p className="dim" style={{ marginTop: 4 }}>
                  How your lifestyle fingerprint appears to compatible flatmates.
                </p>
              </div>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    setPreviewTab("card");
                    setPreviewOpen(true);
                  }}
                >
                  Preview
                </button>
                <button type="button" className="btn" onClick={startEdit}>
                  Edit profile
                </button>
              </div>
            </div>

            <div className="card">
              <div className="row between">
                <b>Profile {completion.pct}% complete</b>
                <span className="num dim sm">
                  {completion.doneCount}/{completion.total}
                </span>
              </div>
              <div
                className="meter"
                role="progressbar"
                aria-valuenow={completion.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                style={{ margin: "10px 0" }}
              >
                <i style={{ width: `${completion.pct}%` }} />
              </div>
              <p className="dim sm">
                {completion.missing.length
                  ? `Still to add: ${completion.missing.join(", ")}. Aim for 80% or more.`
                  : "All done. You look like a very organised flatmate."}
              </p>
            </div>

            <div className="grid g2" style={{ marginTop: 20, alignItems: "start" }}>
              <div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: 10,
                  }}
                >
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="photo-gradient"
                      style={{
                        aspectRatio: "3 / 4",
                        borderRadius: "4px 16px 4px 16px",
                        border: "1px solid var(--line)",
                        overflow: "hidden",
                        position: "relative",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "rgba(var(--lamp-rgb),0.45)",
                        fontFamily: "var(--f-head)",
                        fontWeight: 700,
                        fontSize: 40,
                      }}
                    >
                      {state.profile.photos[i] ? (
                        <img
                          src={state.profile.photos[i]}
                          alt={`Your photo ${i + 1}`}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : i === 0 ? (
                        state.profile.name[0] || "?"
                      ) : null}
                    </div>
                  ))}
                </div>

                <div className="card" style={{ marginTop: 16 }}>
                  <h2>
                    {state.profile.name || "Your name"}, {state.profile.age || "?"}
                  </h2>
                  <div className="dim" style={{ marginTop: 4 }}>
                    {state.profile.occ || "Add your occupation"} ·{" "}
                    {state.profile.locs[0] || state.profile.city}
                    {state.profile.city ? `, ${state.profile.city}` : ""}
                  </div>
                  <p style={{ marginTop: 12 }}>
                    {state.profile.bio.trim() ? (
                      state.profile.bio
                    ) : (
                      <span className="dim">No bio yet. Flatmates like a little personality.</span>
                    )}
                  </p>
                  <div className="row-wrap" style={{ marginTop: 14 }}>
                    <span className="tag">{state.profile.who}</span>
                    <span className="tag num">
                      {formatInr(state.profile.b[0])} – {formatInr(state.profile.b[1])}
                    </span>
                    {state.profile.move && (
                      <span className="tag">
                        Move-in{" "}
                        {new Date(state.profile.move).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    )}
                    <span className="tag">{state.profile.lease} month lease</span>
                    {state.profile.langs.map((l) => (
                      <span key={l} className="tag">
                        {l}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="eyebrow">About me</div>
                <div className="card">
                  {state.profile.about.trim() ? (
                    <p style={{ whiteSpace: "pre-wrap" }}>{state.profile.about}</p>
                  ) : (
                    <p className="dim">
                      Nothing here yet. Tell people what living with you is really like.
                    </p>
                  )}
                </div>

                <div className="eyebrow">Health note (optional)</div>
                <div className="card">
                  {state.profile.health.on ? (
                    <>
                      <div className="row-wrap">
                        {state.profile.health.tags.map((t) => (
                          <span key={t} className="tag">
                            {t}
                          </span>
                        ))}
                      </div>
                      {state.profile.health.note.trim() && (
                        <p style={{ marginTop: 10, whiteSpace: "pre-wrap" }}>
                          {state.profile.health.note}
                        </p>
                      )}
                      <p className="dim sm" style={{ marginTop: 8 }}>
                        Visible to: {HEALTH_VIS[state.profile.health.vis]}
                      </p>
                    </>
                  ) : (
                    <p className="dim">Not shared. Completely optional and never used in matching.</p>
                  )}
                </div>
              </div>

              <div>
                <div className="eyebrow" style={{ marginTop: 0 }}>
                  Verification
                </div>
                <div className="card">
                  <div className="row-wrap">
                    {BADGE_DEFS.map(([k, label, tip]) => (
                      <VerificationBadge
                        key={k}
                        label={label}
                        tip={tip}
                        verified={state.badges[k]}
                      />
                    ))}
                  </div>
                  <Link className="btn ghost small" href="/trust" style={{ marginTop: 14 }}>
                    Verify badges on Trust page
                  </Link>
                </div>

                <div className="eyebrow">Lifestyle fingerprint</div>
                <div className="card">
                  <div className="kv">
                    <span className="dim">Sleep</span>
                    <b className="num">
                      {formatHour(state.profile.ls.sb)} – {formatHour(state.profile.ls.sw)}
                    </b>
                  </div>
                  <div className="kv">
                    <span className="dim">Cleanliness</span>
                    <b>{CLEAN_LABELS[state.profile.ls.clean - 1]}</b>
                  </div>
                  <div className="kv">
                    <span className="dim">Work style</span>
                    <b>{state.profile.ls.work}</b>
                  </div>
                  <div className="kv">
                    <span className="dim">Smoking</span>
                    <b>{state.profile.ls.smk}</b>
                  </div>
                  <div className="kv">
                    <span className="dim">Drinking</span>
                    <b>{state.profile.ls.drk}</b>
                  </div>
                  <div className="kv">
                    <span className="dim">Pets</span>
                    <b>{state.profile.ls.pet}</b>
                  </div>
                  <div className="kv">
                    <span className="dim">Guests</span>
                    <b>{state.profile.ls.gst}</b>
                  </div>
                  <div className="kv">
                    <span className="dim">Noise</span>
                    <b>{state.profile.ls.noi}</b>
                  </div>
                  <div className="kv">
                    <span className="dim">Food</span>
                    <b>{state.profile.ls.food}</b>
                  </div>
                  <div className="kv">
                    <span className="dim">Expenses</span>
                    <b>{state.profile.ls.exp}</b>
                  </div>
                  <div className="kv">
                    <span className="dim">Partner staying over</span>
                    <b>{state.profile.ls.partner}</b>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="card lg">
            <div className="row between" style={{ marginBottom: 16 }}>
              <h2>Edit profile</h2>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn subtle small"
                  onClick={() => {
                    setPreviewTab("card");
                    setPreviewOpen(true);
                  }}
                >
                  Preview
                </button>
                <button type="button" className="btn ghost small" onClick={() => setEditing(false)}>
                  Cancel
                </button>
                <button type="button" className="btn small" onClick={saveEdit}>
                  Save
                </button>
              </div>
            </div>

            <div className="eyebrow">Photos (up to 3)</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
              {[0, 1, 2].map((i) =>
                draft.photos[i] ? (
                  <div
                    key={i}
                    style={{
                      aspectRatio: "3 / 4",
                      borderRadius: "4px 16px 4px 16px",
                      border: "1px solid var(--line)",
                      overflow: "hidden",
                      position: "relative",
                    }}
                  >
                    <img
                      src={draft.photos[i]}
                      alt={`Photo ${i + 1}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <button
                      type="button"
                      className="btn subtle small"
                      style={{ position: "absolute", top: 6, right: 6, minHeight: 32, padding: "0 10px" }}
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          photos: p.photos.filter((_, idx) => idx !== i),
                        }))
                      }
                    >
                      Remove
                    </button>
                  </div>
                ) : i === draft.photos.length ? (
                  <label
                    key={i}
                    className="photo-gradient"
                    style={{
                      aspectRatio: "3 / 4",
                      borderRadius: "4px 16px 4px 16px",
                      border: "1px dashed var(--lamp)",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "var(--lamp-ink)",
                      cursor: "pointer",
                      fontWeight: 600,
                      position: "relative",
                    }}
                  >
                    <span style={{ fontSize: 28 }}>+</span>
                    <span>Add photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                    />
                  </label>
                ) : (
                  <div
                    key={i}
                    className="photo-gradient"
                    style={{
                      aspectRatio: "3 / 4",
                      borderRadius: "4px 16px 4px 16px",
                      border: "1px solid var(--line)",
                    }}
                  />
                )
              )}
            </div>
            <p className="dim sm" style={{ marginTop: 8 }}>
              Photos are shrunk on your device so NestMate stays fast, and only shared after you both agree in chat.
            </p>

            <div className="grid g2" style={{ gap: 14, marginTop: 10 }}>
              <div>
                <label className="f">First name</label>
                <input
                  type="text"
                  maxLength={30}
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="f">Age</label>
                <input
                  type="number"
                  min={18}
                  max={60}
                  value={draft.age || ""}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      age: e.target.value === "" ? 0 : Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div>
                <label className="f">Gender</label>
                <select
                  value={draft.gender}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, gender: e.target.value as Gender }))
                  }
                >
                  <option value="Woman">Woman</option>
                  <option value="Man">Man</option>
                  <option value="Non-binary">Non-binary</option>
                </select>
              </div>
              <div>
                <label className="f">Who is looking</label>
                <select
                  value={draft.who}
                  onChange={(e) => setDraft((p) => ({ ...p, who: e.target.value }))}
                >
                  <option value="Just me">Just me</option>
                  <option value="We’re a couple">We’re a couple</option>
                  <option value="2 to 3 friends together">2 to 3 friends together</option>
                </select>
              </div>
            </div>

            <label className="f">Occupation</label>
            <input
              type="text"
              maxLength={40}
              value={draft.occ}
              onChange={(e) => setDraft((p) => ({ ...p, occ: e.target.value }))}
            />

            <label className="f">
              Bio <span className="num" style={{ float: "right", color: "var(--lamp-ink)" }}>{draft.bio.length} / 150</span>
            </label>
            <textarea
              maxLength={150}
              value={draft.bio}
              placeholder="One line about you. Mention your best habit."
              onChange={(e) => setDraft((p) => ({ ...p, bio: e.target.value }))}
            />

            <label className="f">
              About me <span className="num" style={{ float: "right", color: "var(--lamp-ink)" }}>{draft.about.length} / 500</span>
            </label>
            <textarea
              maxLength={500}
              style={{ minHeight: 130 }}
              value={draft.about}
              placeholder="What’s a normal day like? What are you like to live with?"
              onChange={(e) => setDraft((p) => ({ ...p, about: e.target.value }))}
            />
            <div className="row-wrap" style={{ marginTop: 8 }}>
              {BIO_PROMPTS.map((pr) => (
                <button
                  key={pr}
                  type="button"
                  className="chip"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      about: ((p.about ? p.about + "\n\n" : "") + pr + " ").slice(0, 500),
                    }))
                  }
                >
                  {pr}
                </button>
              ))}
            </div>

            <div className="grid g2" style={{ gap: 14, marginTop: 10 }}>
              <div>
                <label className="f">City</label>
                <select
                  value={draft.city}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, city: e.target.value, locs: [] }))
                  }
                >
                  {ALL_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="f">Move-in date</label>
                <input
                  type="date"
                  value={draft.move}
                  onChange={(e) => setDraft((p) => ({ ...p, move: e.target.value }))}
                />
              </div>
            </div>

            <div className="eyebrow">Areas you like</div>
            <div className="row-wrap">
              {(LOCATIONS[draft.city] || []).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className="chip"
                  aria-pressed={draft.locs.includes(loc)}
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      locs: p.locs.includes(loc)
                        ? p.locs.filter((x) => x !== loc)
                        : [...p.locs, loc],
                    }))
                  }
                >
                  {loc}
                </button>
              ))}
            </div>

            <label className="f">
              Budget{" "}
              <span className="num" style={{ float: "right", color: "var(--lamp-ink)" }}>
                {formatInr(draft.b[0])} – {formatInr(draft.b[1])}
              </span>
            </label>
            <input
              type="range"
              min={3000}
              max={60000}
              step={1000}
              value={draft.b[0]}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDraft((p) => ({ ...p, b: [Math.min(v, p.b[1]), p.b[1]] }));
              }}
            />
            <input
              type="range"
              min={3000}
              max={60000}
              step={1000}
              value={draft.b[1]}
              onChange={(e) => {
                const v = Number(e.target.value);
                setDraft((p) => ({ ...p, b: [p.b[0], Math.max(v, p.b[0])] }));
              }}
            />

            <div className="eyebrow">Languages</div>
            <div className="row-wrap">
              {LANGUAGES.map((l) => (
                <button
                  key={l}
                  type="button"
                  className="chip"
                  aria-pressed={draft.langs.includes(l)}
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      langs: p.langs.includes(l)
                        ? p.langs.filter((x) => x !== l)
                        : [...p.langs, l],
                    }))
                  }
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="eyebrow">Lifestyle fingerprint</div>
            <div className="grid g2" style={{ gap: 14 }}>
              <div>
                <label className="f">Bedtime</label>
                <select
                  value={draft.ls.sb}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, ls: { ...p.ls, sb: Number(e.target.value) } }))
                  }
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {formatHour(h)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="f">Wake up</label>
                <select
                  value={draft.ls.sw}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, ls: { ...p.ls, sw: Number(e.target.value) } }))
                  }
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {formatHour(h)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="f">Cleanliness</label>
                <select
                  value={draft.ls.clean}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, ls: { ...p.ls, clean: Number(e.target.value) } }))
                  }
                >
                  {CLEAN_LABELS.map((c, idx) => (
                    <option key={c} value={idx + 1}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="f">Work style</label>
                <select
                  value={draft.ls.work}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ls: { ...p.ls, work: e.target.value as UserProfile["ls"]["work"] },
                    }))
                  }
                >
                  <option value="WFH">WFH</option>
                  <option value="Office">Office</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </div>
              <div>
                <label className="f">Smoking</label>
                <select
                  value={draft.ls.smk}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ls: { ...p.ls, smk: e.target.value as UserProfile["ls"]["smk"] },
                    }))
                  }
                >
                  <option value="Never">Never</option>
                  <option value="Outside only">Outside only</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>
              <div>
                <label className="f">Drinking</label>
                <select
                  value={draft.ls.drk}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ls: { ...p.ls, drk: e.target.value as UserProfile["ls"]["drk"] },
                    }))
                  }
                >
                  <option value="Never">Never</option>
                  <option value="Socially">Socially</option>
                  <option value="Often">Often</option>
                </select>
              </div>
              <div>
                <label className="f">Pets</label>
                <select
                  value={draft.ls.pet}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ls: { ...p.ls, pet: e.target.value as UserProfile["ls"]["pet"] },
                    }))
                  }
                >
                  <option value="Have a pet">Have a pet</option>
                  <option value="Okay with pets">Okay with pets</option>
                  <option value="Allergic">Allergic</option>
                </select>
              </div>
              <div>
                <label className="f">Guests</label>
                <select
                  value={draft.ls.gst}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ls: { ...p.ls, gst: e.target.value as UserProfile["ls"]["gst"] },
                    }))
                  }
                >
                  <option value="Rarely">Rarely</option>
                  <option value="Sometimes">Sometimes</option>
                  <option value="Open-door policy">Open-door policy</option>
                </select>
              </div>
              <div>
                <label className="f">Noise</label>
                <select
                  value={draft.ls.noi}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ls: { ...p.ls, noi: e.target.value as UserProfile["ls"]["noi"] },
                    }))
                  }
                >
                  <option value="Library mode">Library mode</option>
                  <option value="Normal">Normal</option>
                  <option value="Speaker enthusiast">Speaker enthusiast</option>
                </select>
              </div>
              <div>
                <label className="f">Food</label>
                <select
                  value={draft.ls.food}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ls: { ...p.ls, food: e.target.value as UserProfile["ls"]["food"] },
                    }))
                  }
                >
                  <option value="Veg">Veg</option>
                  <option value="Non-veg">Non-veg</option>
                  <option value="Eggetarian">Eggetarian</option>
                </select>
              </div>
              <div>
                <label className="f">Expenses</label>
                <select
                  value={draft.ls.exp}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ls: { ...p.ls, exp: e.target.value as UserProfile["ls"]["exp"] },
                    }))
                  }
                >
                  <option value="Split everything">Split everything</option>
                  <option value="Separate groceries">Separate groceries</option>
                </select>
              </div>
              <div>
                <label className="f">Partner staying over</label>
                <select
                  value={draft.ls.partner}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, ls: { ...p.ls, partner: e.target.value } }))
                  }
                >
                  <option value="Never">Never</option>
                  <option value="Sometimes">Sometimes</option>
                  <option value="Often">Often</option>
                  <option value="My partner lives with me">My partner lives with me</option>
                </select>
              </div>
            </div>

            <div className="eyebrow">Health note (optional)</div>
            <div className="card" style={{ background: "var(--surface-2)" }}>
              <p className="dim sm">
                Only add this if you want a future flatmate to know about a serious illness or condition. It is never used for matching, scores or filters.
              </p>
              <label className="consent">
                <input
                  type="checkbox"
                  checked={draft.health.on}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, health: { ...p.health, on: e.target.checked } }))
                  }
                />
                <span>I choose to share a health note. I understand it is sensitive information.</span>
              </label>

              {draft.health.on && (
                <div style={{ marginTop: 14 }}>
                  <div className="row-wrap">
                    {HEALTH_TAGS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className="chip"
                        aria-pressed={draft.health.tags.includes(t)}
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            health: {
                              ...p.health,
                              tags: p.health.tags.includes(t)
                                ? p.health.tags.filter((x) => x !== t)
                                : [...p.health.tags, t],
                            },
                          }))
                        }
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <label className="f">
                    In your own words{" "}
                    <span className="num" style={{ float: "right", color: "var(--lamp-ink)" }}>
                      {draft.health.note.length} / 300
                    </span>
                  </label>
                  <textarea
                    maxLength={300}
                    value={draft.health.note}
                    placeholder="What flatmates should know, or any help you may need."
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, health: { ...p.health, note: e.target.value } }))
                    }
                  />
                  <label className="f">Who can see this</label>
                  <select
                    value={draft.health.vis}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        health: { ...p.health, vis: e.target.value as "me" | "match" | "all" },
                      }))
                    }
                  >
                    {Object.entries(HEALTH_VIS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="row" style={{ gap: 12, marginTop: 22 }}>
              <button type="button" className="btn ghost" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button type="button" className="btn" style={{ flex: 1 }} onClick={saveEdit}>
                Save profile
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Preview Modal ("How others see you") */}
      {previewOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Profile preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewOpen(false);
          }}
        >
          <div className="modal-panel">
            <div className="row between">
              <h2>How others see you</h2>
              <button
                type="button"
                className="btn subtle small"
                onClick={() => setPreviewOpen(false)}
              >
                Close
              </button>
            </div>
            <div className="row-wrap" style={{ margin: "12px 0" }}>
              <button
                type="button"
                className="chip"
                aria-pressed={previewTab === "card"}
                onClick={() => setPreviewTab("card")}
              >
                Discover card
              </button>
              <button
                type="button"
                className="chip"
                aria-pressed={previewTab === "full"}
                onClick={() => setPreviewTab("full")}
              >
                Full profile
              </button>
            </div>

            <div
              className="card"
              style={{ background: "var(--bg)", padding: 0, overflow: "hidden" }}
            >
              {previewTab === "card" ? (
                <>
                  <div
                    className="photo-gradient"
                    style={{
                      height: 230,
                      position: "relative",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {activeProfile.photos[0] ? (
                      <img
                        src={activeProfile.photos[0]}
                        alt="Preview"
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <span
                        style={{
                          fontFamily: "var(--f-head)",
                          fontWeight: 700,
                          fontSize: 110,
                          color: "rgba(var(--lamp-rgb),0.35)",
                        }}
                      >
                        {activeProfile.name[0] || "?"}
                      </span>
                    )}
                    <div
                      className="overlay-pill"
                      style={{
                        position: "absolute",
                        top: 12,
                        right: 12,
                      }}
                    >
                      <CompatibilityRings score={82} width={52} showScore />
                    </div>
                  </div>
                  <div style={{ padding: 16 }}>
                    <b style={{ fontFamily: "var(--f-head)", fontSize: 20 }}>
                      {activeProfile.name || "Your name"}, {activeProfile.age || "?"}
                    </b>
                    <div className="dim sm">
                      {activeProfile.occ || "Your occupation"} ·{" "}
                      {activeProfile.locs[0] || activeProfile.city}, {activeProfile.city}
                    </div>
                    <div className="row-wrap" style={{ marginTop: 10 }}>
                      <span className="chip good">{activeProfile.ls.work}</span>
                      <span className="chip good">{activeProfile.ls.food} kitchen</span>
                      <span className="chip good">Sleeps {formatHour(activeProfile.ls.sb)}</span>
                    </div>
                    <p className="fric">
                      Example friction line. It shows where your habits differ from the viewer’s.
                    </p>
                  </div>
                </>
              ) : (
                <div style={{ padding: 18 }}>
                  <b style={{ fontFamily: "var(--f-head)", fontSize: 22 }}>
                    {activeProfile.name || "Your name"}, {activeProfile.age || "?"}
                  </b>
                  <div className="dim sm">
                    {activeProfile.occ || "Your occupation"} ·{" "}
                    {activeProfile.locs[0] || activeProfile.city}, {activeProfile.city}
                  </div>
                  {activeProfile.bio.trim() && (
                    <p style={{ marginTop: 10 }}>{activeProfile.bio}</p>
                  )}
                  {activeProfile.about.trim() && (
                    <>
                      <div className="eyebrow">About me</div>
                      <p style={{ whiteSpace: "pre-wrap" }}>{activeProfile.about}</p>
                    </>
                  )}
                  <div className="eyebrow">Lifestyle</div>
                  <div className="row-wrap">
                    <span className="tag">
                      Sleep {formatHour(activeProfile.ls.sb)}–{formatHour(activeProfile.ls.sw)}
                    </span>
                    <span className="tag">{CLEAN_LABELS[activeProfile.ls.clean - 1]}</span>
                    <span className="tag">{activeProfile.ls.work}</span>
                    <span className="tag">{activeProfile.ls.food}</span>
                  </div>
                </div>
              )}
            </div>
            <p className="dim sm" style={{ marginTop: 12 }}>
              Your phone number and email are never shown to other people.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
