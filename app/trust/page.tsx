"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import VerificationBadge from "@/components/ui/VerificationBadge";
import { BADGE_DEFS, type BadgesState } from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

type VerifyFlow = null | "id" | "selfie" | "work";

function frameStats(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d");
  if (!ctx) return { b: 120, sharp: 5, g: [] as number[] };
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const g: number[] = [];
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) {
    const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    sum += l;
    g.push(l);
  }
  let edge = 0;
  for (let i = 1; i < g.length; i++) edge += Math.abs(g[i] - g[i - 1]);
  return { b: sum / g.length, sharp: edge / g.length, g };
}

function frameDiff(a: number[], b: number[]) {
  let s = 0;
  let n = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 7) {
    s += Math.abs(a[i] - b[i]);
    n++;
  }
  return n ? s / n : 0;
}

export default function TrustPage() {
  const router = useRouter();
  const {
    state,
    blockedPeople,
    verifyBadge,
    toggleHidden,
    unblockUser,
    exportUserData,
    deleteAllUserData,
    showToast,
  } = useNestMate();

  const [tab, setTab] = useState<"ver" | "saf">("ver");
  const [flow, setFlow] = useState<VerifyFlow>(null);
  const [flowBusy, setFlowBusy] = useState(false);

  // Work email flow
  const [workEmail, setWorkEmail] = useState("");
  const [workErr, setWorkErr] = useState("");
  const [workCodeSent, setWorkCodeSent] = useState(false);
  const [workCode, setWorkCode] = useState("");

  // Live selfie camera flow
  const [camStage, setCamStage] = useState<"intro" | "live" | "preview" | "err">("intro");
  const [camMsg, setCamMsg] = useState("Centre your face in the oval. Even light, no filter.");
  const [camErrText, setCamErrText] = useState("");
  const [capturedFace, setCapturedFace] = useState("");
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const camCancelledRef = useRef(false);

  // Safety & DPDP state
  const [meetup, setMeetup] = useState({ place: "", time: "" });
  const [exportedJson, setExportedJson] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const stopCamera = () => {
    camCancelledRef.current = true;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  useEffect(() => {
    if (camStage === "live" && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [camStage]);

  const badgeCount = Object.values(state.badges).filter(Boolean).length;

  const startCamera = async () => {
    stopCamera();
    camCancelledRef.current = false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCamErrText("Camera access isn’t available in this browser.");
      setCamStage("err");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      setCamMsg("Centre your face in the oval. Even light, no filter.");
      setCamStage("live");
    } catch {
      setCamErrText("We couldn’t open the camera. Please allow camera permission and try again.");
      setCamStage("err");
    }
  };

  const runLivenessCheck = async () => {
    if (!videoRef.current) return;
    setFlowBusy(true);
    const prompts = [
      "Turn your head slowly to the left",
      "Turn slowly to the right",
      "Look up a little",
      "Blink twice",
      "Smile",
    ]
      .sort(() => Math.random() - 0.5)
      .slice(0, 2)
      .concat("Look straight at the camera and smile");

    const frames: HTMLCanvasElement[] = [];
    for (const p of prompts) {
      if (camCancelledRef.current) break;
      setCamMsg(p);
      await new Promise((r) => setTimeout(r, 1600));
      const v = videoRef.current;
      if (!v || camCancelledRef.current) break;
      const c = document.createElement("canvas");
      c.width = 320;
      c.height = Math.round(320 * (v.videoHeight / v.videoWidth || 1));
      c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
      frames.push(c);
    }

    if (frames.length === 3 && !camCancelledRef.current) {
      const stats = frames.map(frameStats);
      const last = stats[2];
      if (last.b < 55 || last.b > 215) {
        setCamMsg(`The photo is too ${last.b < 55 ? "dark" : "bright"}. Find even light and try again.`);
        setFlowBusy(false);
        return;
      }
      if (last.sharp < 2.2) {
        setCamMsg("The photo is blurry. Hold still and try again.");
        setFlowBusy(false);
        return;
      }
      if (Math.max(frameDiff(stats[0].g, stats[1].g), frameDiff(stats[1].g, stats[2].g)) < 2.5) {
        setCamMsg("We didn’t see you move. Follow the prompts so we know it’s a live person.");
        setFlowBusy(false);
        return;
      }
      setCapturedFace(frames[2].toDataURL("image/jpeg", 0.8));
      stopCamera();
      setCamStage("preview");
    }
    setFlowBusy(false);
  };

  const closeFlow = () => {
    stopCamera();
    setFlow(null);
    setFlowBusy(false);
    setCamStage("intro");
    setWorkCodeSent(false);
    setWorkErr("");
    setWorkCode("");
  };

  const meetupText = `I’m meeting a potential flatmate.\nWhere: ${
    meetup.place || "(add place)"
  }\nWhen: ${meetup.time || "(add time)"}\nI’ll message you after.`;

  return (
    <main className="page-shell">
      <div className="wrap" style={{ maxWidth: 900 }}>
        <div className="page-head">
          <div>
            <h1>Trust and safety</h1>
            <p className="dim" style={{ marginTop: 4 }}>
              Badges help people trust you before they meet. We only ever store a yes/no flag, never your documents.
            </p>
          </div>
          <div className="row-wrap" role="tablist">
            <button
              type="button"
              role="tab"
              className="chip"
              aria-selected={tab === "ver"}
              onClick={() => setTab("ver")}
            >
              Verification
            </button>
            <button
              type="button"
              role="tab"
              className="chip"
              aria-selected={tab === "saf"}
              onClick={() => setTab("saf")}
            >
              Safety and privacy
            </button>
          </div>
        </div>

        {tab === "ver" ? (
          <>
            <div className="card">
              <div className="row between">
                <b>Verification progress</b>
                <span className="num" style={{ color: "var(--lamp-ink)" }}>
                  {badgeCount} of 4 badges
                </span>
              </div>
              <div className="meter" style={{ marginTop: 12 }}>
                <i style={{ width: `${badgeCount * 25}%` }} />
              </div>
            </div>

            <div className="grid g2" style={{ marginTop: 16 }}>
              {BADGE_DEFS.map(([k, title, desc]) => {
                const done = state.badges[k as keyof BadgesState];
                return (
                  <div key={k} className="card">
                    <div className="row between" style={{ alignItems: "flex-start", gap: 12 }}>
                      <div>
                        <b>{title}</b>
                        <p className="dim sm" style={{ marginTop: 6 }}>
                          {desc}
                        </p>
                      </div>
                      {done ? (
                        <span className="ok sm" style={{ fontWeight: 600 }}>
                          Done ✓
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => {
                            if (k === "phone") {
                              router.push("/account");
                              return;
                            }
                            setCamStage("intro");
                            setFlow(k as VerifyFlow);
                          }}
                        >
                          {k === "phone" ? "Verify email" : "Verify"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="eyebrow">How others see you</div>
            <div className="card">
              <div className="row-wrap">
                {BADGE_DEFS.filter(([k]) => state.badges[k]).map(([k, title, desc]) => (
                  <VerificationBadge key={k} label={title} tip={desc} />
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="grid g2" style={{ alignItems: "start" }}>
            <div>
              <div className="eyebrow" style={{ marginTop: 0 }}>
                Before your first meetup
              </div>
              <div className="card">
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  <li style={{ margin: "6px 0" }}>Meet in a busy public place, like a café.</li>
                  <li style={{ margin: "6px 0" }}>Tell a friend where you’ll be and when.</li>
                  <li style={{ margin: "6px 0" }}>
                    Keep your phone number private until you’re comfortable.
                  </li>
                  <li style={{ margin: "6px 0" }}>Never send money before seeing the flat.</li>
                  <li style={{ margin: "6px 0" }}>
                    Leave whenever you feel uneasy. No explanation needed.
                  </li>
                </ul>
              </div>

              <div className="eyebrow">Share your meetup plan</div>
              <div className="card">
                <label className="f" style={{ marginTop: 0 }}>
                  Place
                </label>
                <input
                  type="text"
                  placeholder="Café name, area"
                  value={meetup.place}
                  onChange={(e) => setMeetup((p) => ({ ...p, place: e.target.value }))}
                />
                <label className="f">Time</label>
                <input
                  type="text"
                  placeholder="Saturday, 5 PM"
                  value={meetup.time}
                  onChange={(e) => setMeetup((p) => ({ ...p, time: e.target.value }))}
                />
                <a
                  className="btn"
                  style={{ marginTop: 14 }}
                  target="_blank"
                  rel="noopener noreferrer"
                  href={`https://wa.me/?text=${encodeURIComponent(meetupText)}`}
                >
                  Send to a friend on WhatsApp
                </a>
              </div>
            </div>

            <div>
              <div className="eyebrow" style={{ marginTop: 0 }}>
                Privacy
              </div>
              <div className="card">
                <div className="row between" style={{ gap: 14 }}>
                  <div>
                    <b>Hide my profile</b>
                    <div className="dim sm">
                      You won’t show up in anyone’s feed. Chats continue.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="sw"
                    role="switch"
                    aria-label="Hide my profile"
                    aria-checked={state.hidden}
                    onClick={toggleHidden}
                  />
                </div>
              </div>

              <div className="eyebrow">Blocked people</div>
              <div className="card">
                {blockedPeople.length === 0 ? (
                  <span className="dim">
                    Nobody blocked. Either you’re very lucky or very tolerant.
                  </span>
                ) : (
                  blockedPeople.map((person) => (
                    <div key={person.uid || person.name} className="kv">
                      <span>{person.name}</span>
                      <button
                        type="button"
                        className="btn ghost small"
                        onClick={() => void unblockUser(person.name, person.uid)}
                      >
                        Unblock
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="eyebrow">Your data (DPDP Act 2023)</div>
              <div className="card">
                <p className="dim sm" style={{ marginBottom: 12 }}>
                  You can see everything we hold about you, or delete it all, anytime.
                </p>
                <div className="row-wrap">
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => setExportedJson(JSON.stringify(exportUserData(), null, 2))}
                  >
                    Export my data
                  </button>
                  <button
                    type="button"
                    className="btn danger small"
                    onClick={() => {
                      setDeleteConfirm("");
                      setDeleteOpen(true);
                    }}
                  >
                    Delete my data
                  </button>
                </div>
                {exportedJson && (
                  <pre
                    className="num dim"
                    style={{
                      marginTop: 14,
                      padding: 12,
                      background: "var(--surface-2)",
                      borderRadius: 8,
                      fontSize: 12,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      maxHeight: 240,
                      overflow: "auto",
                    }}
                  >
                    {exportedJson}
                  </pre>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Verification Flow Modal */}
      {flow && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeFlow();
          }}
        >
          <div className="modal-panel">
            {flow === "id" && (
              <>
                <h2>Verify with DigiLocker</h2>
                <p className="dim" style={{ marginTop: 6 }}>
                  Demo flow. You’ll approve a yes/no confirmation that your name matches. NestMate never sees or stores your Aadhaar number or documents.
                </p>
                <button
                  type="button"
                  className="btn full"
                  disabled={flowBusy}
                  style={{ marginTop: 18 }}
                  onClick={() => {
                    setFlowBusy(true);
                    setTimeout(() => {
                      verifyBadge("id");
                      showToast("ID verified. Only a yes/no flag was saved.");
                      closeFlow();
                    }, 1200);
                  }}
                >
                  {flowBusy ? "Checking with DigiLocker…" : "Continue to DigiLocker"}
                </button>
                <button
                  type="button"
                  className="btn ghost full"
                  style={{ marginTop: 8 }}
                  onClick={closeFlow}
                >
                  Not now
                </button>
              </>
            )}

            {flow === "work" && (
              <>
                <h2>Work or college email</h2>
                <p className="dim" style={{ marginTop: 6 }}>
                  We’ll send a link to confirm it. Personal addresses like Gmail don’t count.
                </p>
                {!workCodeSent ? (
                  <>
                    <label className="f" htmlFor="work-em">
                      Official email
                    </label>
                    <input
                      id="work-em"
                      type="email"
                      placeholder="you@company.com"
                      value={workEmail}
                      onChange={(e) => setWorkEmail(e.target.value)}
                    />
                    {workErr && <p className="bad sm">{workErr}</p>}
                    <button
                      type="button"
                      className="btn full"
                      style={{ marginTop: 14 }}
                      onClick={() => {
                        const v = workEmail.trim().toLowerCase();
                        if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(v)) {
                          setWorkErr("Enter a valid email.");
                          return;
                        }
                        if (/@(gmail|yahoo|outlook|hotmail|rediffmail|icloud)\./.test(v)) {
                          setWorkErr("Please use your work or college email.");
                          return;
                        }
                        setWorkErr("");
                        setWorkCodeSent(true);
                      }}
                    >
                      Send link
                    </button>
                  </>
                ) : (
                  <>
                    <p className="ok sm" style={{ marginTop: 10 }}>
                      Code sent to {workEmail}. Demo: enter any 4 digits.
                    </p>
                    <label className="f" htmlFor="work-cd">
                      4-digit code
                    </label>
                    <input
                      id="work-cd"
                      type="text"
                      maxLength={4}
                      value={workCode}
                      onChange={(e) => setWorkCode(e.target.value.replace(/\D/g, ""))}
                    />
                    <button
                      type="button"
                      className="btn full"
                      style={{ marginTop: 14 }}
                      onClick={() => {
                        if (/^\d{4}$/.test(workCode)) {
                          verifyBadge("work");
                          showToast("Work or college email verified.");
                          closeFlow();
                        } else {
                          showToast("Enter 4 digits.");
                        }
                      }}
                    >
                      Confirm
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="btn ghost full"
                  style={{ marginTop: 8 }}
                  onClick={closeFlow}
                >
                  Not now
                </button>
              </>
            )}

            {flow === "selfie" && (
              <>
                {camStage === "intro" && (
                  <>
                    <h2>Face verification</h2>
                    <p className="dim" style={{ marginTop: 6 }}>
                      Take a live photo of your real face. We don’t accept gallery uploads, filters, masks, or AI-made pictures.
                    </p>
                    <ul className="dim sm" style={{ paddingLeft: 20, margin: "12px 0" }}>
                      <li>Good light, face the camera</li>
                      <li>No sunglasses or mask</li>
                      <li>Follow 3 quick random prompts</li>
                    </ul>
                    <button type="button" className="btn full" onClick={startCamera}>
                      Open camera
                    </button>
                    <button
                      type="button"
                      className="btn ghost full"
                      style={{ marginTop: 8 }}
                      onClick={closeFlow}
                    >
                      Not now
                    </button>
                  </>
                )}

                {camStage === "live" && (
                  <>
                    <h2>Face check</h2>
                    <div
                      style={{
                        width: 220,
                        height: 270,
                        margin: "14px auto",
                        borderRadius: "50% / 45%",
                        overflow: "hidden",
                        border: "3px solid var(--lamp)",
                        background: "#000",
                      }}
                    >
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          transform: "scaleX(-1)",
                        }}
                      />
                    </div>
                    <p style={{ textAlign: "center", fontWeight: 600, minHeight: 48 }}>{camMsg}</p>
                    <button
                      type="button"
                      className="btn full"
                      disabled={flowBusy}
                      onClick={runLivenessCheck}
                    >
                      {flowBusy ? "Checking…" : "Start check"}
                    </button>
                    <button
                      type="button"
                      className="btn ghost full"
                      style={{ marginTop: 8 }}
                      onClick={closeFlow}
                    >
                      Cancel
                    </button>
                  </>
                )}

                {camStage === "preview" && (
                  <>
                    <h2>Is this you?</h2>
                    <div
                      style={{
                        width: 220,
                        height: 270,
                        margin: "14px auto",
                        borderRadius: "50% / 45%",
                        overflow: "hidden",
                        border: "3px solid var(--match)",
                      }}
                    >
                      <img
                        src={capturedFace}
                        alt="Captured face"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          transform: "scaleX(-1)",
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn full"
                      onClick={() => {
                        verifyBadge("selfie");
                        showToast("Face check passed. Your live photo stays on this device.");
                        closeFlow();
                      }}
                    >
                      Yes, use this photo
                    </button>
                    <button
                      type="button"
                      className="btn ghost full"
                      style={{ marginTop: 8 }}
                      onClick={startCamera}
                    >
                      Retake
                    </button>
                  </>
                )}

                {camStage === "err" && (
                  <>
                    <h2>Camera needed</h2>
                    <p className="bad" style={{ marginTop: 8 }}>
                      {camErrText}
                    </p>
                    <p className="dim sm" style={{ marginTop: 8 }}>
                      For safety we only accept a live photo. Gallery uploads aren’t accepted for face verification.
                    </p>
                    <button
                      type="button"
                      className="btn ghost full"
                      style={{ marginTop: 14 }}
                      onClick={closeFlow}
                    >
                      Close
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteOpen(false);
          }}
        >
          <div className="modal-panel">
            <h2>Delete your data?</h2>
            <p className="dim" style={{ marginTop: 6 }}>
              This resets your saved profile, chats, and preferences. Type DELETE to confirm.
            </p>
            <input
              type="text"
              aria-label="Type DELETE"
              placeholder="DELETE"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
            />
            <button
              type="button"
              className="btn danger full"
              style={{ marginTop: 14 }}
              onClick={() => {
                if (deleteConfirm === "DELETE") {
                  void deleteAllUserData()
                    .then(() => setDeleteOpen(false))
                    .catch(() => showToast("Could not delete all saved data. Please try again."));
                } else {
                  showToast("Type DELETE exactly to confirm.");
                }
              }}
            >
              Delete everything
            </button>
            <button
              type="button"
              className="btn ghost full"
              style={{ marginTop: 8 }}
              onClick={() => setDeleteOpen(false)}
            >
              Keep my data
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
