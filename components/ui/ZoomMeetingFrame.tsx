"use client";

import { useEffect, useRef, useState } from "react";

interface ZoomMeetingFrameProps {
  meetingNumber: string;
  password: string;
  sdkKey: string;
  signature: string;
  userName: string;
  onEnded: () => void;
  onError: (message: string) => void;
}

export default function ZoomMeetingFrame({
  meetingNumber,
  password,
  sdkKey,
  signature,
  userName,
  onEnded,
  onError,
}: ZoomMeetingFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const joinSentRef = useRef(false);
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleMessage = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== iframeRef.current?.contentWindow ||
        !event.data ||
        typeof event.data !== "object" ||
        !("type" in event.data)
      ) {
        return;
      }

      const message = event.data as { type: unknown; message?: unknown };
      if (message.type === "nestmate-zoom-ready") {
        setSdkReady(true);
      } else if (message.type === "nestmate-zoom-joined") {
        setJoined(true);
        setError("");
      } else if (message.type === "nestmate-zoom-ended") {
        onEnded();
      } else if (message.type === "nestmate-zoom-error") {
        const detail =
          typeof message.message === "string" && message.message.length <= 240
            ? message.message
            : "Zoom could not connect. Check camera and microphone permissions.";
        setError(detail);
        onError(detail);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onEnded, onError]);

  useEffect(() => {
    if (!frameLoaded) return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: "nestmate-zoom-ping" },
      window.location.origin
    );
  }, [frameLoaded]);

  useEffect(() => {
    const frame = iframeRef.current?.contentWindow;
    if (!sdkReady || !frame || joinSentRef.current) return;

    joinSentRef.current = true;
    setSdkReady(false);
    frame.postMessage(
      {
        type: "nestmate-zoom-join",
        meetingNumber,
        password,
        sdkKey,
        signature,
        userName,
      },
      window.location.origin
    );
  }, [meetingNumber, password, sdkKey, sdkReady, signature, userName]);

  return (
    <div className="zoom-meeting-frame">
      <iframe
        ref={iframeRef}
        title="Zoom video call"
        src="/zoom-meeting.html"
        allow="camera; microphone; fullscreen; display-capture"
        allowFullScreen
        onLoad={() => setFrameLoaded(true)}
      />
      {!joined && (
        <div className={`zoom-call-status${error ? " error" : ""}`} role="status">
          {error || "Connecting securely to Zoom…"}
        </div>
      )}
    </div>
  );
}
