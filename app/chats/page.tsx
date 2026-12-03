"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChatIcon } from "@/components/ui/Icons";
import {
  CHAT_ICEBREAKERS,
  compressImageFile,
  HOUSE_RULE_FIELDS,
  LADDER_STEPS,
  LADDER_TIPS,
  VIDEO_CALL_INVITE_PREFIX,
} from "@/lib/nestmate-data";
import { useNestMate } from "@/lib/store";

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  let line = "";
  let curY = y;
  for (const word of text.split(" ")) {
    const test = line + word + " ";
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      line = word + " ";
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, curY);
}

function getVideoCallRoom(text: string) {
  const match = /^__nestmate_video_call__:(nm-[a-f0-9]{32})$/i.exec(text);
  return match?.[1] || null;
}

function ChatsContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");

  const {
    authReady,
    user,
    state,
    allChats,
    blockedUids,
    blockedByUids,
    setActiveChatId,
    sendMessage,
    blockUser,
    unblockUser,
    advanceLadder,
    requestPhotos,
    updateHouseRules,
    agreeHouseRules,
    resetHouseRulesAgreement,
    showToast,
  } = useNestMate();

  const [selectedId, setSelectedId] = useState<string>(
    initialId || allChats[0]?.id || ""
  );
  const [mobileShowThread, setMobileShowThread] = useState(!!initialId);
  const [subView, setSubView] = useState<"chat" | "rules">("chat");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [startingCall, setStartingCall] = useState(false);
  const [rulesImgUrl, setRulesImgUrl] = useState<string | null>(null);

  // Video call state
  const [callState, setCallState] = useState<{
    active: boolean;
    ringing: boolean;
    room: string;
    startedAt: number;
  } | null>(null);
  const callTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialId && allChats.some((c) => c.id === initialId)) {
      setSelectedId(initialId);
      setMobileShowThread(true);
    }
  }, [initialId, allChats]);

  const currentChat = useMemo(
    () => allChats.find((c) => c.id === selectedId) || allChats[0] || null,
    [selectedId, allChats]
  );

  useEffect(() => {
    setActiveChatId(authReady ? currentChat?.id || "" : "");
  }, [authReady, currentChat?.id, setActiveChatId]);
  useEffect(() => () => setActiveChatId(""), [setActiveChatId]);
  const currentChatBlockedByMe = Boolean(
    currentChat &&
      (state.blocked.includes(currentChat.name) ||
        (!!currentChat.peerUid && blockedUids.includes(currentChat.peerUid)))
  );
  const currentChatBlockedByOther = Boolean(
    currentChat?.peerUid && blockedByUids.includes(currentChat.peerUid)
  );
  const currentChatBlocked = currentChatBlockedByMe || currentChatBlockedByOther;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentChat?.msgs.length, subView]);

  const handleSend = async () => {
    if (!currentChat || !draft.trim() || sending) return;
    setSending(true);
    try {
      if (await sendMessage(currentChat.id, draft.trim())) setDraft("");
    } catch (error) {
      console.error("Could not send chat message", error);
      showToast("Message not sent. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentChat) return;
    if (currentChatBlocked) {
      showToast(`Unblock ${currentChat.name} before sharing photos.`);
      e.target.value = "";
      return;
    }
    let dataUrl: string;
    try {
      dataUrl = await compressImageFile(file, 800);
    } catch {
      showToast("That file isn’t an image we can read.");
      e.target.value = "";
      return;
    }
    try {
      await sendMessage(currentChat.id, "", dataUrl);
    } catch (error) {
      console.error("Could not send shared photo", error);
      showToast("Photo not sent. Check your connection and try again.");
    }
    e.target.value = "";
  };

  const startVideoCall = async () => {
    if (!currentChat) return;
    if (currentChatBlocked) {
      showToast(`Unblock ${currentChat.name} before starting a call.`);
      return;
    }
    if (currentChat.step < 1) {
      showToast("Unlock “Video call” in the Compatibility Ladder first.");
      return;
    }
    if (startingCall) return;

    setStartingCall(true);
    try {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      const room = `nm-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
      const sent = await sendMessage(
        currentChat.id,
        `${VIDEO_CALL_INVITE_PREFIX}${room}`,
        undefined,
        "sys"
      );
      if (!sent) return;

      setCallState({ active: true, ringing: true, room, startedAt: Date.now() });
      callTimer.current = setTimeout(() => {
        setCallState((prev) => (prev ? { ...prev, ringing: false, startedAt: Date.now() } : null));
      }, 1800);
    } catch (error) {
      console.error("Could not start video call", error);
      showToast("Could not start the video call. Try again.");
    } finally {
      setStartingCall(false);
    }
  };

  const joinVideoCall = (room: string) => {
    if (!currentChat || currentChatBlocked) return;
    if (currentChat.step < 1) {
      showToast("Unlock “Video call” in the Compatibility Ladder first.");
      return;
    }
    setCallState({ active: true, ringing: false, room, startedAt: Date.now() });
  };

  const endVideoCall = () => {
    if (callTimer.current) clearTimeout(callTimer.current);
    if (callState && !callState.ringing && currentChat) {
      const sec = Math.max(1, Math.round((Date.now() - callState.startedAt) / 1000));
      const durStr = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
      void sendMessage(currentChat.id, `Video call ended · ${durStr}`, undefined, "sys");
    }
    setCallState(null);
  };

  const generateHouseRulesImage = () => {
    if (!currentChat) return;
    const r = currentChat.rules;
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 800;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const color = (name: string) => styles.getPropertyValue(name).trim();
    ctx.fillStyle = color("--bg");
    ctx.fillRect(0, 0, 600, 800);
    ctx.strokeStyle = color("--lamp");
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 552, 752);

    ctx.fillStyle = color("--lamp-ink");
    ctx.font = '700 46px "Bricolage Grotesque", sans-serif';
    ctx.fillText("House Rules", 48, 104);

    ctx.fillStyle = color("--dim");
    ctx.font = '20px "Instrument Sans", sans-serif';
    ctx.fillText(`You & ${currentChat.name} · ${currentChat.city}`, 48, 142);

    [
      ["Cleaning", r.clean],
      ["Guests", r.guests],
      ["Quiet hours", r.quiet],
      ["Bills", r.bills],
    ].forEach(([label, val], idx) => {
      const y = 216 + idx * 125;
      ctx.fillStyle = color("--dim");
      ctx.font = '18px "Instrument Sans", sans-serif';
      ctx.fillText(label.toUpperCase(), 48, y);
      ctx.fillStyle = color("--text");
      ctx.font = '600 28px "Instrument Sans", sans-serif';
      wrapCanvasText(ctx, val, 48, y + 40, 500, 34);
    });

    ctx.fillStyle = color("--match");
    ctx.font = '20px "JetBrains Mono", monospace';
    ctx.fillText("Agreed by both · NestMate", 48, 736);

    setRulesImgUrl(canvas.toDataURL("image/png"));
  };

  const jitsiUrl = callState
    ? `https://meet.jit.si/${callState.room}#config.prejoinConfig.enabled=false&config.disableDeepLinking=true&userInfo.displayName=${encodeURIComponent(state.profile.name || "NestMate user")}`
    : "";

  if (!authReady) {
    return (
      <main className="page-shell">
        <div className="wrap">
          <div className="page-head">
            <div>
              <h1>Chats</h1>
              <p className="dim">Loading your conversations…</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <div className="wrap">
        <div className="page-head">
          <div>
            <h1>Chats</h1>
            <p className="dim" style={{ marginTop: 4 }}>
              Your mutual matches. Walk each one up the Compatibility Ladder before you decide.
            </p>
          </div>
        </div>

        <div className="chat-shell">
          {/* Left Pane: Conversations List */}
          <aside
            className={`chat-pane${mobileShowThread ? " chat-hide-mobile" : ""}`}
            style={{ padding: 14, gap: 10, overflowY: "auto", maxHeight: 700 }}
          >
            <div className="num dim sm" style={{ padding: "4px 6px" }}>
              {allChats.length} MUTUAL {allChats.length === 1 ? "MATCH" : "MATCHES"}
            </div>
            {allChats.length === 0 ? (
              <div className="card" style={{ background: "var(--surface-2)", padding: 16 }}>
                <div className="row gap" style={{ marginBottom: 8 }}>
                  <ChatIcon size={16} color="var(--lamp-ink)" />
                  <b>No conversations yet</b>
                </div>
                <p className="dim sm">
                  Like compatible flatmates in Discover. When it’s mutual, your chat unlocks here.
                </p>
                <Link href="/discover" className="btn small" style={{ marginTop: 12 }}>
                  Go to Discover
                </Link>
              </div>
            ) : (
              allChats.map((m) => {
              const selected = currentChat?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(m.id);
                    setSubView("chat");
                    setRulesImgUrl(null);
                    setMobileShowThread(true);
                  }}
                  style={{
                    display: "flex",
                    gap: 12,
                    alignItems: "center",
                    width: "100%",
                    textAlign: "left",
                    background: selected ? "var(--surface-2)" : "var(--bg)",
                    border: `1px solid ${selected ? "var(--lamp)" : "var(--line)"}`,
                    borderRadius: "4px 18px 4px 18px",
                    padding: 12,
                    color: "var(--text)",
                    cursor: "pointer",
                  }}
                >
                  <span
                    style={{
                      flex: "none",
                      width: 46,
                      height: 46,
                      borderRadius: "50%",
                      background: "var(--surface)",
                      border: "1px solid var(--lamp)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: "var(--f-head)",
                      fontWeight: 700,
                      fontSize: 20,
                      color: "var(--lamp-ink)",
                    }}
                  >
                    {m.name[0]}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="row between">
                      <b>
                        {m.name}, {m.age}
                      </b>
                      <span className="num" style={{ color: "var(--lamp-ink)", fontSize: 16 }}>
                        {m.score}
                      </span>
                    </span>
                    <div
                      className="dim sm"
                      style={{
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        marginTop: 2,
                      }}
                    >
                      {m.msgs[m.msgs.length - 1]?.text || "Photo"}
                    </div>
                    <div className="sm" style={{ color: "var(--lamp-ink)", marginTop: 2 }}>
                      Step {m.step + 1} of 4 · {LADDER_STEPS[m.step]}
                      {m.isRealUser ? " · Live" : " · Sample"}
                    </div>
                  </span>
                </button>
              );
            }))}
          </aside>

          {/* Right Pane: Active Thread or House Rules Builder */}
          <section
            className={`chat-pane${!mobileShowThread ? " chat-hide-mobile" : ""}`}
            style={{ minHeight: 620 }}
          >
            {!currentChat ? (
              <div
                style={{
                  padding: 32,
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  gap: 10,
                }}
              >
                <ChatIcon size={32} color="var(--lamp-ink)" />
                <h3>No active conversation</h3>
                <p className="dim sm" style={{ maxWidth: 340 }}>
                  Head to Discover to find flatmates who match your sleep, cleanliness, and budget.
                </p>
                <Link href="/discover" className="btn small" style={{ marginTop: 6 }}>
                  Explore Discover
                </Link>
              </div>
            ) : subView === "chat" ? (
              <>
                {/* Thread Header */}
                <div
                  className="row between"
                  style={{
                    padding: "14px 18px",
                    borderBottom: "1px solid var(--line)",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div className="row gap">
                    <button
                      type="button"
                      className="btn subtle small mobile-only-inline"
                      onClick={() => setMobileShowThread(false)}
                    >
                      ← List
                    </button>
                    <div>
                      <h2 style={{ fontSize: 20 }}>
                        {currentChat.name}, {currentChat.age}
                      </h2>
                      <div className="dim sm">
                        {currentChat.loc}, {currentChat.city} · no phone numbers shared
                      </div>
                    </div>
                  </div>
                  <div className="row gap">
                    <button
                      type="button"
                      className="btn ghost small"
                      onClick={() =>
                        void (currentChatBlockedByMe
                          ? unblockUser(currentChat.name, currentChat.peerUid)
                          : blockUser(currentChat.name, currentChat.peerUid))
                      }
                    >
                      {currentChatBlockedByMe ? "Unblock" : "Block"}
                    </button>
                    <button
                      type="button"
                      className="btn ghost small"
                      disabled={currentChatBlocked}
                      onClick={() => setSubView("rules")}
                    >
                      House Rules
                    </button>
                    <button
                      type="button"
                      className="btn small"
                      disabled={currentChatBlocked || startingCall}
                      onClick={() => void startVideoCall()}
                    >
                      {startingCall ? "Sending invite…" : "Video call"}
                    </button>
                  </div>
                </div>

                {/* Compatibility Ladder */}
                <div
                  style={{
                    padding: "14px 18px",
                    borderBottom: "1px solid var(--line)",
                    background: "rgba(var(--lamp-rgb), 0.03)",
                  }}
                >
                  <div
                    aria-label="Compatibility Ladder"
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(4, 1fr)",
                      gap: 8,
                    }}
                  >
                    {LADDER_STEPS.map((label, idx) => {
                      const on = idx <= currentChat.step;
                      const now = idx === currentChat.step;
                      return (
                        <div key={label}>
                          <i
                            style={{
                              display: "block",
                              height: 4,
                              borderRadius: 2,
                              background: on ? "var(--lamp)" : "var(--line)",
                            }}
                          />
                          <span
                            style={{
                              display: "block",
                              fontSize: 12,
                              marginTop: 5,
                              color: now ? "var(--lamp-ink)" : "var(--dim)",
                              fontWeight: now ? 600 : 400,
                            }}
                          >
                            {idx + 1}. {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <p className="dim sm" style={{ marginTop: 10 }}>
                    {LADDER_TIPS[currentChat.step]}
                  </p>

                  <div className="row-wrap" style={{ marginTop: 10 }}>
                    {currentChat.step < 3 ? (
                      <button
                        type="button"
                        className="btn small"
                        disabled={currentChat.pend || currentChatBlocked}
                        onClick={() => advanceLadder(currentChat.id)}
                      >
                        {currentChat.pend
                          ? `Waiting for ${currentChat.name}…`
                          : `${currentChat.stepRequestedByOther ? "Accept" : "Unlock"}: ${LADDER_STEPS[currentChat.step + 1]}`}
                      </button>
                    ) : (
                      <span className="ok sm" style={{ fontWeight: 600 }}>
                        Ladder complete ✓
                      </span>
                    )}

                    {currentChat.photos ? (
                      <label className="btn ghost small" style={{ position: "relative" }}>
                        Send a photo
                        <input
                          type="file"
                          accept="image/*"
                          disabled={currentChatBlocked}
                          onChange={handlePhotoUpload}
                          style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }}
                        />
                      </label>
                    ) : (
                      <button
                        type="button"
                        className="btn ghost small"
                        disabled={currentChat.pph || currentChatBlocked}
                        onClick={() => requestPhotos(currentChat.id)}
                      >
                        {currentChat.pph ? "Photo request sent…" : "Ask to share photos"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Messages */}
                <div style={{ flex: 1, padding: "14px 18px", overflowY: "auto", maxHeight: 380 }}>
                  {currentChat.msgs.map((msg) => (
                    <div
                      key={msg.id}
                      className={`chat-bubble${
                        msg.who === "me" ? " me" : msg.who === "sys" ? " sys" : ""
                      }`}
                    >
                      {msg.image && (
                        <img
                          src={msg.image}
                          alt="Shared photo"
                          style={{ maxWidth: 240, borderRadius: 10, display: "block", marginBottom: 4 }}
                        />
                      )}
                      {(() => {
                        const room = getVideoCallRoom(msg.text);
                        if (!room) return msg.text;
                        return (
                          <div>
                            <span>
                              {msg.senderUid === user?.uid
                                ? "Video call invitation sent."
                                : `${currentChat.name} invited you to a video call.`}
                            </span>{" "}
                            <button
                              type="button"
                              className="btn small"
                              disabled={currentChatBlocked}
                              onClick={() => joinVideoCall(room)}
                            >
                              Join video call
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>

                {/* Icebreaker Chips & Input */}
                {currentChatBlocked ? (
                  <p className="banner sm" role="status" style={{ margin: 12 }}>
                    {currentChatBlockedByMe
                      ? `You blocked ${currentChat.name}.`
                      : `${currentChat.name} blocked you.`} This conversation is read-only. Use Unblock to resume if you blocked them.
                  </p>
                ) : (
                  <div style={{ padding: "10px 18px 16px", borderTop: "1px solid var(--line)" }}>
                    <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 10 }}>
                      {CHAT_ICEBREAKERS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          className="chip"
                          style={{ flex: "none", minHeight: 36, fontSize: 13 }}
                          onClick={() => setDraft(q)}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                    <div className="row gap">
                      <input
                        type="text"
                        placeholder="Write a message…"
                        aria-label="Message"
                        maxLength={300}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void handleSend();
                        }}
                        style={{ marginTop: 0, flex: 1 }}
                      />
                      <button type="button" className="btn" disabled={sending} onClick={() => void handleSend()}>
                        {sending ? "Sending…" : "Send"}
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* House Rules Card View */
              <div style={{ padding: 20, overflowY: "auto" }}>
                <div className="row between" style={{ marginBottom: 10 }}>
                  <div className="row gap">
                    <button
                      type="button"
                      className="btn ghost small"
                      onClick={() => setSubView("chat")}
                    >
                      ← Back to chat
                    </button>
                    <h2>House Rules Card</h2>
                  </div>
                </div>
                <p className="dim">
                  Agree on the basics before you decide. You both need to say yes.
                </p>

                <div className="grid g2" style={{ gap: 14, marginTop: 8 }}>
                  {HOUSE_RULE_FIELDS.map((field) => (
                    <div key={field.key}>
                      <label className="f">{field.label}</label>
                      <select
                        disabled={currentChat.rules.ag[0]}
                        value={currentChat.rules[field.key]}
                        onChange={(e) =>
                          updateHouseRules(currentChat.id, { [field.key]: e.target.value })
                        }
                      >
                        {field.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <p className="num dim sm" style={{ marginTop: 16 }}>
                  You: {currentChat.rules.ag[0] ? "agreed" : "not yet"} · {currentChat.name}:{" "}
                  {currentChat.rules.ag[1] ? "agreed" : "waiting"}
                </p>

                <div className="row-wrap" style={{ marginTop: 12 }}>
                  {!currentChat.rules.ag[0] ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => agreeHouseRules(currentChat.id)}
                    >
                      I agree to these
                    </button>
                  ) : !(currentChat.rules.ag[0] && currentChat.rules.ag[1]) ? (
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => resetHouseRulesAgreement(currentChat.id)}
                    >
                      Change rules
                    </button>
                  ) : null}
                </div>

                {currentChat.rules.ag[0] && currentChat.rules.ag[1] && (
                  <div
                    className="card hot"
                    style={{ marginTop: 18, background: "var(--bg)" }}
                  >
                    <b style={{ fontFamily: "var(--f-head)", fontSize: 22, color: "var(--lamp-ink)" }}>
                      House Rules
                    </b>
                    <div className="dim sm">
                      You & {currentChat.name} · {currentChat.city}
                    </div>
                    <dl style={{ margin: "10px 0 0" }}>
                      {HOUSE_RULE_FIELDS.map((f) => (
                        <div key={f.key} style={{ marginTop: 10 }}>
                          <dt className="eyebrow" style={{ margin: 0 }}>
                            {f.label}
                          </dt>
                          <dd style={{ margin: 0, fontWeight: 600 }}>
                            {currentChat.rules[f.key]}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <p className="ok sm" style={{ marginTop: 14 }}>
                      Agreed by both ✓
                    </p>

                    <div className="row-wrap" style={{ marginTop: 14 }}>
                      <button
                        type="button"
                        className="btn small"
                        onClick={generateHouseRulesImage}
                      >
                        Make image
                      </button>
                      <a
                        className="btn ghost small"
                        target="_blank"
                        rel="noopener noreferrer"
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `House Rules (You & ${currentChat.name})\n` +
                            HOUSE_RULE_FIELDS.map(
                              (f) => `${f.label}: ${currentChat.rules[f.key]}`
                            ).join("\n") +
                            "\nAgreed on NestMate"
                        )}`}
                      >
                        Share on WhatsApp
                      </a>
                    </div>

                    {rulesImgUrl && (
                      <div style={{ marginTop: 14 }}>
                        <img
                          src={rulesImgUrl}
                          alt="House rules card"
                          style={{
                            width: "100%",
                            maxWidth: 320,
                            borderRadius: 8,
                            border: "1px solid var(--line)",
                          }}
                        />
                        <div style={{ marginTop: 8 }}>
                          <a
                            href={rulesImgUrl}
                            download={`nestmate-house-rules-${currentChat.name.toLowerCase()}.png`}
                            className="btn subtle small"
                          >
                            Download PNG
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Video Call Modal */}
      {callState?.active && currentChat && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "var(--bg)",
            zIndex: 70,
            display: "flex",
            flexDirection: "column",
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Video call"
        >
          {callState.ringing ? (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 16,
                padding: 24,
                textAlign: "center",
              }}
            >
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: "50%",
                  border: "2px solid var(--lamp)",
                  background: "var(--surface-2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "var(--f-head)",
                  fontWeight: 700,
                  fontSize: 44,
                  color: "var(--lamp-ink)",
                }}
              >
                {currentChat.name[0]}
              </div>
              <h2>{currentChat.name}</h2>
              <p className="dim">Calling…</p>
              <button
                type="button"
                className="btn"
                style={{ background: "var(--friction)", borderColor: "var(--friction)" }}
                onClick={endVideoCall}
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <iframe
                title={`Video call with ${currentChat.name}`}
                src={jitsiUrl}
                allow="camera; microphone; fullscreen; display-capture"
                style={{ flex: 1, border: 0, width: "100%" }}
              />
              <div
                className="row between"
                style={{
                  padding: "12px 18px",
                  background: "var(--surface)",
                  borderTop: "1px solid var(--line)",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <span className="dim sm">Call hosted by Jitsi Meet. Allow camera and microphone when prompted.</span>
                <a
                  className="btn ghost small"
                  href={jitsiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Not loading? Open in new tab
                </a>
                <button
                  type="button"
                  className="btn small"
                  style={{ background: "var(--friction)", borderColor: "var(--friction)" }}
                  onClick={endVideoCall}
                >
                  End call
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}

export default function ChatsPage() {
  return (
    <Suspense fallback={<main className="page-shell"><div className="wrap"><p className="dim">Loading chats…</p></div></main>}>
      <ChatsContent />
    </Suspense>
  );
}
