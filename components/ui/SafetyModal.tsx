"use client";

import { useEffect, useMemo, useState } from "react";
import { SEED_PROFILES } from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

export default function SafetyModal() {
  const {
    safetyOpen,
    setSafetyOpen,
    state,
    publicUsers,
    allChats,
    blockUser,
    toggleHidden,
    showToast,
  } = useNestMate();
  const [target, setTarget] = useState("");
  const [reporting, setReporting] = useState(false);
  const people = useMemo(
    () =>
      Array.from(
        new Set([
          ...publicUsers.map((person) => person.name),
          ...allChats.map((chat) => chat.name),
          ...(process.env.NODE_ENV === "production"
            ? []
            : ["Ayesha", "Shivam", "Meghana", "Neha", ...SEED_PROFILES.slice(0, 10).map((person) => person.name)]),
        ])
      ).filter((name) => name && !state.blocked.includes(name)),
    [allChats, publicUsers, state.blocked]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSafetyOpen(false);
    };
    if (safetyOpen) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [safetyOpen, setSafetyOpen]);

  useEffect(() => {
    if (!people.includes(target)) setTarget(people[0] || "");
  }, [people, target]);

  if (!safetyOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Safety controls"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSafetyOpen(false);
      }}
    >
      <div className="modal-panel">
        <div className="row between">
          <h2>Safety controls</h2>
          <button className="btn subtle small" type="button" onClick={() => setSafetyOpen(false)}>
            Close
          </button>
        </div>
        <p className="dim sm" style={{ marginTop: 6 }}>
          Block and hide controls work in this demo. Reports are not connected to a moderation service yet.
        </p>

        <label className="f" htmlFor="safety-who">
          Person
        </label>
        <select id="safety-who" value={target} onChange={(e) => setTarget(e.target.value)}>
          {!people.length && <option value="">No members or chats available</option>}
          {people.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <div className="row-wrap" style={{ marginTop: 16 }}>
          <button
            className="btn ghost small"
            type="button"
            disabled={!target}
            onClick={() => {
              blockUser(target);
              setSafetyOpen(false);
            }}
          >
            Block {target}
          </button>
          <button
            className="btn ghost small"
            type="button"
            onClick={() => setReporting((r) => !r)}
          >
            Report
          </button>
          <button
            className="btn subtle small"
            type="button"
            onClick={() => {
              toggleHidden();
              setSafetyOpen(false);
            }}
          >
            {state.hidden ? "Unhide my profile" : "Hide my profile"}
          </button>
        </div>

        {reporting && (
          <div className="card" style={{ marginTop: 16 }}>
            <p className="dim sm" role="status">
              No report was sent or saved. Do not enter personal or safety details here.
            </p>
            <button
              className="btn ghost full"
              type="button"
              style={{ marginTop: 14 }}
              onClick={() => {
                setReporting(false);
                showToast("Report feature is not available in this demo.");
              }}
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
