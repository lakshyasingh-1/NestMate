"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChatIcon } from "@/components/ui/Icons";
import ZoomMeetingFrame from "@/components/ui/ZoomMeetingFrame";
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

function getZoomCallInvite(text: string) {
  const prefix = `${VIDEO_CALL_INVITE_PREFIX}zoom:`;
  if (!text.startsWith(prefix)) return null;
  const payload = text.slice(prefix.length);
  const separator = payload.indexOf(":");
  if (separator < 0) return null;
  const meetingNumber = payload.slice(0, separator);
  if (!/^\d{9,12}$/.test(meetingNumber)) return null;

  try {
    return {
      meetingNumber,
      password: decodeURIComponent(payload.slice(separator + 1)),
    };
  } catch {
    return null;
  }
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
    editMessage,
    deleteMessage,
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
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [updatingMessage, setUpdatingMessage] = useState(false);
  const [startingCall, setStartingCall] = useState(false);
  const [rulesImgUrl, setRulesImgUrl] = useState<string | null>(null);

  // Video call state
  const [callState, setCallState] = useState<{
    meetingNumber: string;
    password: string;
    sdkKey: string;
    signature: string;
    userName: string;
    startedAt: number;
  } | null>(null);
  const [joiningCall, setJoiningCall] = useState(false);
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

  const handleEditMessage = async (messageId: string) => {
    if (!currentChat || updatingMessage) return;
    setUpdatingMessage(true);
    try {
      if (await editMessage(currentChat.id, messageId, editingDraft)) {
        setEditingMessageId(null);
        setEditingDraft("");
      }
    } catch (error) {
      console.error("Could not edit chat message", error);
      showToast("Message could not be edited. Check your connection and try again.");
    } finally {
      setUpdatingMessage(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!currentChat || updatingMessage || !window.confirm("Delete this message?")) return;
    setUpdatingMessage(true);
    try {
      if (await deleteMessage(currentChat.id, messageId)) {
        if (editingMessageId === messageId) setEditingMessageId(null);
      }
    } catch (error) {
      console.error("Could not delete chat message", error);
      showToast("Message could not be deleted. Check your connection and try again.");
    } finally {
      setUpdatingMessage(false);
    }
  };

  const requestZoomSession = async (action: "create" | "join", inviteText?: string) => {
    if (!user || !currentChat) throw new Error("Sign in to start a Zoom call.");
    const token = await user.getIdToken();
    const response = await fetch("/api/zoom/meeting", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action,
        chatId: currentChat.id,
        ...(inviteText ? { inviteText } : {}),
      }),
    });
    const responseText = await response.text();
    let result: unknown;
    try {
      result = JSON.parse(responseText);
    } catch {
      const contentType = response.headers.get("content-type") || "unknown content type";
      console.error("Zoom endpoint returned a non-JSON response", {
        status: response.status,
        contentType,
      });
      throw new Error(
        `Zoom endpoint returned a non-JSON response (HTTP ${response.status}, ${contentType}). Check that the latest deployment is active.`
      );
    }
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      console.error("Zoom endpoint returned an invalid JSON payload", {
        status: response.status,
      });
      throw new Error(`Zoom endpoint returned invalid data (HTTP ${response.status}).`);
    }
    const data = result as Record<string, unknown>;
    if (!response.ok) {
      throw new Error(
        typeof data.error === "string" ? data.error : "Could not prepare the Zoom call."
      );
    }
    if (
      typeof data.meetingNumber !== "string" ||
      typeof data.password !== "string" ||
      typeof data.sdkKey !== "string" ||
      typeof data.signature !== "string" ||
      typeof data.userName !== "string"
    ) {
      throw new Error("Zoom returned incomplete call details.");
    }
    return {
      meetingNumber: data.meetingNumber,
      password: data.password,
      sdkKey: data.sdkKey,
      signature: data.signature,
      userName: data.userName,
    };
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
    if (!currentChat.isRealUser || !user) {
      showToast("Zoom calls are available for signed-in, real-member matches.");
      return;
    }
    if (startingCall) return;

    setStartingCall(true);
    try {
      const session = await requestZoomSession("create");
      const inviteText =
        `${VIDEO_CALL_INVITE_PREFIX}zoom:${session.meetingNumber}:${encodeURIComponent(session.password)}`;
      const sent = await sendMessage(
        currentChat.id,
        inviteText,
        undefined,
        "sys"
      );
      if (!sent) return;

      setCallState({ ...session, startedAt: Date.now() });
    } catch (error) {
      console.error("Could not start video call", error);
      showToast(error instanceof Error ? error.message : "Could not start the Zoom call.");
    } finally {
      setStartingCall(false);
    }
  };

  const joinVideoCall = async (inviteText: string) => {
    if (!currentChat || currentChatBlocked) return;
    if (currentChat.step < 1) {
      showToast("Unlock “Video call” in the Compatibility Ladder first.");
      return;
    }
    if (joiningCall) return;
    setJoiningCall(true);
    try {
      const session = await requestZoomSession("join", inviteText);
      setCallState({ ...session, startedAt: Date.now() });
    } catch (error) {
      console.error("Could not join Zoom call", error);
      showToast(error instanceof Error ? error.message : "Could not join the Zoom call.");
    } finally {
      setJoiningCall(false);
    }
  };

  const endVideoCall = useCallback(() => {
    if (callState && currentChat) {
      const sec = Math.max(1, Math.round((Date.now() - callState.startedAt) / 1000));
      const durStr = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
      void sendMessage(currentChat.id, `Video call ended · ${durStr}`, undefined, "sys");
    }
    setCallState(null);
  }, [callState, currentChat, sendMessage]);

  const handleZoomError = useCallback(
    (message: string) => {
      console.error("Zoom Meeting SDK error", message);
      showToast(`Zoom call: ${message}`);
    },
    [showToast]
  );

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
        <div className="page-head chat-page-head">
          <div>
            <div className="eyebrow chat-eyebrow">YOUR MATCHES, YOUR PACE</div>
            <h1>Chats</h1>
            <p className="dim" style={{ marginTop: 4 }}>
              Get to know your future flatmates, one thoughtful conversation at a time.
            </p>
          </div>
          <div className="chat-page-summary">
            <span className="chat-summary-icon"><ChatIcon size={20} color="var(--lamp-ink)" /></span>
            <span>
              <strong>{allChats.length} {allChats.length === 1 ? "connection" : "connections"}</strong>
              <small>Mutual matches</small>
            </span>
          </div>
        </div>

        <div className="chat-shell">
          {/* Left Pane: Conversations List */}
          <aside
            className={`chat-pane chat-sidebar${mobileShowThread ? " chat-hide-mobile" : ""}`}
          >
            <div className="chat-list-heading">
              <div>
                <strong>Your conversations</strong>
                <span className="dim sm">Good things start with hello.</span>
              </div>
              <span className="chat-count">{allChats.length}</span>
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
                  className={`chat-contact${selected ? " active" : ""}`}
                  onClick={() => {
                    setSelectedId(m.id);
                    setSubView("chat");
                    setRulesImgUrl(null);
                    setMobileShowThread(true);
                  }}
                >
                  <span className="chat-avatar">
                    {m.name[0]}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="row between">
                      <b>
                        {m.name}, {m.age}
                      </b>
                      <span className="chat-score num">
                        {m.score}%
                      </span>
                    </span>
                    <div className="chat-preview dim sm">
                      {m.msgs[m.msgs.length - 1]?.text || "Photo"}
                    </div>
                    <div className="chat-step-line sm">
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
                <div className="row between chat-thread-top">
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
                <div className="chat-message-list">
                  {currentChat.msgs.map((msg) => (
                    <div
                      key={msg.id}
                      className={`chat-bubble${
                        msg.who === "me" ? " me" : msg.who === "sys" ? " sys" : ""
                      }`}
                    >
                      {editingMessageId === msg.id ? (
                        <div className="chat-message-edit">
                          <textarea
                            aria-label="Edit message"
                            maxLength={500}
                            value={editingDraft}
                            onChange={(event) => setEditingDraft(event.target.value)}
                            autoFocus
                          />
                          <div className="row gap">
                            <button
                              type="button"
                              className="btn small"
                              disabled={updatingMessage || !editingDraft.trim()}
                              onClick={() => void handleEditMessage(msg.id)}
                            >
                              {updatingMessage ? "Saving…" : "Save"}
                            </button>
                            <button
                              type="button"
                              className="btn ghost small"
                              disabled={updatingMessage}
                              onClick={() => setEditingMessageId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {msg.image && (
                            <img
                              src={msg.image}
                              alt="Shared photo"
                              style={{ maxWidth: 240, borderRadius: 10, display: "block", marginBottom: 4 }}
                            />
                          )}
                          {(() => {
                            const zoomInvite = getZoomCallInvite(msg.text);
                            const legacyInvite = getVideoCallRoom(msg.text);
                            if (!zoomInvite && !legacyInvite) return msg.text;
                            return (
                              <div>
                                <span>
                                  {legacyInvite
                                    ? "This older call invite is no longer available. Start a new Zoom call."
                                    : msg.senderUid === user?.uid
                                      ? "Zoom call invitation sent."
                                      : `${currentChat.name} invited you to a Zoom call.`}
                                </span>{" "}
                                {zoomInvite && (
                                  <button
                                    type="button"
                                    className="btn small"
                                    disabled={currentChatBlocked || joiningCall}
                                    onClick={() => void joinVideoCall(msg.text)}
                                  >
                                    {joiningCall ? "Joining Zoom…" : "Join Zoom call"}
                                  </button>
                                )}
                              </div>
                            );
                          })()}
                          {msg.who === "me" && (
                            <div className="chat-message-actions">
                              {!msg.image && msg.text.trim() && (
                                <button
                                  type="button"
                                  disabled={updatingMessage}
                                  onClick={() => {
                                    setEditingMessageId(msg.id);
                                    setEditingDraft(msg.text);
                                  }}
                                >
                                  Edit
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={updatingMessage}
                                onClick={() => void handleDeleteMessage(msg.id)}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </>
                      )}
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
                  <div className="chat-composer">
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
                      <button
                        type="button"
                        className="btn"
                        disabled={sending}
                        onClick={() => void handleSend()}
                      >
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
      {callState && currentChat && (
        <div className="zoom-call-modal" role="dialog" aria-modal="true" aria-label="Zoom video call">
          <div className="zoom-call-header">
            <div>
              <strong>Zoom call with {currentChat.name}</strong>
              <span>Allow camera and microphone access when your browser asks.</span>
            </div>
            <button type="button" className="btn small" onClick={endVideoCall}>
              Leave call
            </button>
          </div>
          <ZoomMeetingFrame
            meetingNumber={callState.meetingNumber}
            password={callState.password}
            sdkKey={callState.sdkKey}
            signature={callState.signature}
            userName={callState.userName}
            onEnded={endVideoCall}
            onError={handleZoomError}
          />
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
