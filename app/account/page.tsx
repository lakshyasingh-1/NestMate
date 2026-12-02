"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { sendEmailVerification, signOut } from "firebase/auth";
import { auth, firebaseReady } from "@/lib/firebase";
import { useNestMate } from "@/lib/store";

function formatVerifyError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: string }).code)
      : "";
  if (code === "auth/too-many-requests") {
    return "Too many verification emails sent. Wait a few minutes before trying again (auth/too-many-requests).";
  }
  if (code === "auth/operation-not-allowed") {
    return "Firebase has email/password sign-in disabled. Enable it in Firebase Console → Authentication → Sign-in method.";
  }
  if (code === "auth/unauthorized-domain" || code === "auth/unauthorized-continue-uri") {
    return "Firebase rejected this website domain. Add localhost, 127.0.0.1, and your deployed domain in Authentication → Settings → Authorized domains.";
  }
  if (code === "auth/invalid-continue-uri") {
    return "Firebase rejected the verification return URL. Check Authentication → Templates and the authorized domains.";
  }
  if (code === "auth/quota-exceeded") {
    return "Firebase’s email quota has been reached. Wait and try again, or check Firebase Console → Authentication → Usage.";
  }
  if (code === "auth/network-request-failed") {
    return "Network problem while talking to Firebase. Check your internet connection.";
  }
  if (code === "auth/user-token-expired" || code === "auth/requires-recent-login") {
    return "Your session expired. Sign out and sign in again, then resend.";
  }
  return code
    ? `Firebase could not send the email (${code}). Check Authentication → Templates, the Email/Password provider, and your project’s email quota.`
    : "Couldn’t send verification email right now. Try again in a moment.";
}

export default function AccountPage() {
  const router = useRouter();
  const { user, authReady, cloudSynced, emailVerified, refreshAuthUser } = useNestMate();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err" | ""; s: string }>({ t: "", s: "" });

  useEffect(() => {
    if (authReady && firebaseReady && !user && !auth?.currentUser) {
      router.replace("/login?next=%2Faccount");
    }
  }, [authReady, user, router]);

  // Show signup verification outcome from query string if present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get("verify");
    const c = params.get("code");
    if (v === "sent") {
      setMsg({
        t: "ok",
        s: "Verification email sent! Check your Inbox, Spam, or Promotions folder.",
      });
    } else if (v === "err") {
      setMsg({
        t: "err",
        s: formatVerifyError(c ? { code: c } : null),
      });
    }
  }, []);

  const checkVerified = useCallback(
    async (silent = false) => {
      const current = auth?.currentUser ?? user;
      if (!current) return;
      if (!silent) setBusy(true);
      try {
        const verified = await refreshAuthUser();
        if (verified) {
          setMsg({ t: "ok", s: "Email verified via Firebase. Thank you!" });
        } else if (!silent) {
          setMsg({
            t: "err",
            s: "Not verified yet. Open the link from noreply@nestmate-cee94.firebaseapp.com in your inbox or spam folder, then tap “I’ve verified”.",
          });
        }
      } catch {
        if (!silent) {
          setMsg({ t: "err", s: "Couldn’t check verification right now. Please try again." });
        }
      } finally {
        if (!silent) setBusy(false);
      }
    },
    [refreshAuthUser, user]
  );

  // Auto-refresh when switching back to this tab after clicking the link in email
  useEffect(() => {
    if (!authReady || !user || emailVerified) return;
    const onFocus = () => {
      void checkVerified(true);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [authReady, checkVerified, emailVerified, user]);

  const resendVerification = async () => {
    const current = auth?.currentUser ?? user;
    if (!current) return;
    setBusy(true);
    setMsg({ t: "", s: "" });
    try {
      await sendEmailVerification(current);
      setMsg({
        t: "ok",
        s: `Verification email sent to ${current.email}! Check Inbox, Spam, and Promotions (from noreply@nestmate-cee94.firebaseapp.com).`,
      });
    } catch (error) {
      setMsg({ t: "err", s: formatVerifyError(error) });
    } finally {
      setBusy(false);
    }
  };

  if (!firebaseReady) {
    return (
      <main className="auth">
        <div className="card">
          <h1>Firebase not configured</h1>
          <p className="dim" style={{ marginTop: 8 }}>
            Add your <code>NEXT_PUBLIC_FIREBASE_*</code> keys to <code>.env.local</code>.
          </p>
        </div>
      </main>
    );
  }

  if (!authReady || !user) {
    return (
      <main className="auth">
        <p className="dim">Checking sign-in…</p>
      </main>
    );
  }

  return (
    <main className="auth">
      <div className="card">
        <span className="num dim sm">
          FIREBASE ACCOUNT · {cloudSynced ? "CLOUD SYNC ON" : "LOCAL + AUTH"}
        </span>
        <h1 style={{ marginTop: 6 }}>
          Hi{user.displayName ? `, ${user.displayName}` : ""}
        </h1>
        <p className="dim">{user.email}</p>

        {emailVerified ? (
          <p className="msg ok">Email verified.</p>
        ) : (
          <div className="banner">
            <b>Please verify your email.</b>
            <p className="sm dim" style={{ margin: "6px 0 12px" }}>
              Firebase sends the verification link to <b>{user.email}</b>. Check your
              Spam or Promotions tab if it isn’t in your inbox.
            </p>
            <div className="row-wrap">
              <button
                className="btn small"
                type="button"
                disabled={busy}
                onClick={() => checkVerified(false)}
              >
                {busy ? "Checking…" : "I’ve verified"}
              </button>
              <button
                className="btn ghost small"
                type="button"
                disabled={busy}
                onClick={resendVerification}
              >
                {busy ? "Sending…" : "Send / Resend email"}
              </button>
            </div>
          </div>
        )}

        <p className={`msg ${msg.t}`} role="status">
          {msg.s}
        </p>

        <div className="row-wrap" style={{ marginTop: 14 }}>
          <Link className="btn" href="/onboarding">
            Complete onboarding
          </Link>
          <Link className="btn ghost" href="/dashboard">
            Open Dashboard
          </Link>
          <Link className="btn subtle" href="/profile">
            Edit Profile
          </Link>
          <button
            className="btn danger"
            type="button"
            onClick={async () => {
              await signOut(auth!);
              router.replace("/");
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
