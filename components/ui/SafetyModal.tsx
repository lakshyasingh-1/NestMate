"use client";

import { useEffect, useMemo, useState } from "react";
import { SEED_PROFILES } from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

type PersonOption = { key: string; name: string; uid?: string };

export default function SafetyModal() {
  const {
    safetyOpen,
    setSafetyOpen,
    state,
    publicUsers,
    allChats,
    blockedUids,
    blockedByUids,
    blockedPeople,
    blockUser,
    unblockUser,
    toggleHidden,
    showToast,
  } = useNestMate();
  const [target, setTarget] = useState("");
  const [reporting, setReporting] = useState(false);
  const people = useMemo(
    () => {
      const candidates: PersonOption[] = [
        ...publicUsers.map((person) => ({
          key: person.uid ? `uid:${person.uid}` : `name:${person.name}`,
          name: person.name,
          uid: person.uid,
        })),
        ...allChats.map((chat) => ({
          key: chat.peerUid ? `uid:${chat.peerUid}` : `name:${chat.name}`,
          name: chat.name,
          uid: chat.peerUid,
        })),
        ...(process.env.NODE_ENV === "production"
          ? []
          : ["Ayesha", "Shivam", "Meghana", "Neha", ...SEED_PROFILES.slice(0, 10).map((person) => person.name)].map(
              (name) => ({ key: `name:${name}`, name })
            )),
      ];
      const unique = new Map<string, PersonOption>();
      candidates.forEach((person) => {
        if (!unique.has(person.key)) unique.set(person.key, person);
      });
      return Array.from(unique.values()).filter(
        (person) =>
          person.name &&
          !state.blocked.includes(person.name) &&
          (!person.uid ||
            (!blockedUids.includes(person.uid) && !blockedByUids.includes(person.uid)))
      );
    },
    [allChats, blockedByUids, blockedUids, publicUsers, state.blocked]
  );
  const selectedPerson = people.find((person) => person.key === target);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSafetyOpen(false);
    };
    if (safetyOpen) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [safetyOpen, setSafetyOpen]);

  useEffect(() => {
    if (!people.some((person) => person.key === target)) setTarget(people[0]?.key || "");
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
          Blocking prevents both accounts from sending chat messages. Reports are not connected to a moderation service yet.
        </p>

        <label className="f" htmlFor="safety-who">
          Person
        </label>
        <select id="safety-who" value={target} onChange={(e) => setTarget(e.target.value)}>
          {!people.length && <option value="">No members or chats available</option>}
          {people.map((person) => (
            <option key={person.key} value={person.key}>
              {person.name}
            </option>
          ))}
        </select>

        <div className="row-wrap" style={{ marginTop: 16 }}>
          <button
            className="btn ghost small"
            type="button"
            disabled={!selectedPerson}
            onClick={async () => {
              if (selectedPerson && await blockUser(selectedPerson.name, selectedPerson.uid)) {
                setSafetyOpen(false);
              }
            }}
          >
            Block {selectedPerson?.name || "member"}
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

        <div className="eyebrow" style={{ marginTop: 22 }}>Blocked people</div>
        <div className="card">
          {blockedPeople.length === 0 ? (
            <span className="dim">Nobody blocked.</span>
          ) : (
            blockedPeople.map((person) => (
              <div key={person.uid || person.name} className="row between" style={{ padding: "6px 0" }}>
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
