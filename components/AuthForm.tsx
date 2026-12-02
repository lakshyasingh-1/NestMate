"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { auth, firebaseReady } from "@/lib/firebase";
import LampIcon from "@/components/ui/LampIcon";

type Mode = "login" | "signup" | "forgot";

const ERR: Record<string, string> = {
  "auth/email-already-in-use": "That email already has an account. Try signing in.",
  "auth/invalid-email": "That email doesn’t look right.",
  "auth/weak-password": "Use at least 8 characters for your password.",
  "auth/invalid-credential": "Wrong email or password.",
  "auth/user-not-found": "No account with that email.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/too-many-requests": "Too many tries. Wait a few minutes and try again.",
  "auth/network-request-failed": "Network problem. Check your connection.",
  "auth/operation-not-allowed":
    "Email sign-in isn’t switched on in Firebase yet. Enable Email/Password in the Firebase console.",
};

const friendly = (e: unknown) => {
  const code =
    typeof e === "object" && e !== null && "code" in e && typeof e.code === "string"
      ? e.code
      : "";
  return ERR[code] ?? "Something went wrong. Please try again.";
};

const TITLE = {
  login: "Welcome back",
  signup: "Create your account",
  forgot: "Reset your password",
};

function getLoginDestination() {
  const requested = new URLSearchParams(window.location.search).get("next");
  if (!requested) return "/dashboard";

  try {
    const destination = new URL(requested, window.location.origin);
    if (destination.origin === window.location.origin) {
      return `${destination.pathname}${destination.search}${destination.hash}`;
    }
  } catch {
    return "/dashboard";
  }

  return "/dashboard";
}

export default function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "err"; s: string } | null>(null);

  if (!firebaseReady) {
    return (
      <main className="auth">
        <div className="card">
          <h1>Almost there</h1>
          <p className="dim" style={{ marginTop: 8 }}>
            Firebase keys are missing. Add the <code>NEXT_PUBLIC_FIREBASE_*</code> values to{" "}
            <code>.env.local</code>, then restart <code>npm run dev</code>.
          </p>
        </div>
      </main>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!auth) {
      setMsg({ t: "err", s: "Firebase Auth is unavailable. Check your Firebase setup and reload." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "signup") {
        if (password.length < 8) throw { code: "auth/weak-password" };
        const cleanName = name.trim().slice(0, 30);
        if (cleanName) {
          try {
            sessionStorage.setItem("nestmate_pending_name", cleanName);
          } catch {
            // ignore
          }
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        try {
          await sendEmailVerification(cred.user);
          router.push("/account?verify=sent");
        } catch (verifyErr) {
          const vCode =
            typeof verifyErr === "object" && verifyErr !== null && "code" in verifyErr
              ? String((verifyErr as { code?: string }).code)
              : "unknown";
          router.push(`/account?verify=err&code=${encodeURIComponent(vCode)}`);
        }
      } else if (mode === "login") {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        router.replace(getLoginDestination());
      } else {
        await sendPasswordResetEmail(auth, email.trim());
        setMsg({
          t: "ok",
          s: "If that email has an account, a reset link is on its way.",
        });
      }
    } catch (error) {
      setMsg({ t: "err", s: friendly(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="card">
        <div className="row gap" style={{ marginBottom: 14 }}>
          <LampIcon size={28} glow={0.75} />
          <span className="num dim sm">NESTMATE · FIREBASE AUTH</span>
        </div>
        <h1>{TITLE[mode]}</h1>
        <p className="dim" style={{ marginTop: 6 }}>
          {mode === "signup"
            ? "Free to join. We’ll send a Firebase verification link to your email."
            : mode === "login"
            ? "Sign in with your email and password."
            : "Enter your email and we’ll send a reset link."}
        </p>

        <form onSubmit={submit}>
          {mode === "signup" && (
            <>
              <label className="f" htmlFor="nm">
                First name
              </label>
              <input
                id="nm"
                type="text"
                autoComplete="given-name"
                maxLength={30}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Riya"
              />
            </>
          )}

          <label className="f" htmlFor="em">
            Email
          </label>
          <input
            id="em"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />

          {mode !== "forgot" && (
            <>
              <label className="f" htmlFor="pw">
                Password
              </label>
              <input
                id="pw"
                type={show ? "text" : "password"}
                required
                minLength={mode === "signup" ? 8 : undefined}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <label className="consent">
                <input
                  type="checkbox"
                  checked={show}
                  onChange={(e) => setShow(e.target.checked)}
                />
                <span>Show password</span>
              </label>
            </>
          )}

          {mode === "signup" && (
            <label className="consent">
              <input
                type="checkbox"
                required
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
              />
              <span>
                I agree to NestMate processing my data to find matches (DPDP Act 2023). I can export or delete my saved NestMate data anytime.
              </span>
            </label>
          )}

          <button className="btn full" type="submit" disabled={busy} style={{ marginTop: 22 }}>
            {busy
              ? "Please wait…"
              : mode === "signup"
              ? "Create account & verify email"
              : mode === "login"
              ? "Sign in"
              : "Send reset link"}
          </button>
        </form>

        <p className={`msg ${msg?.t ?? ""}`} role="status">
          {msg?.s}
        </p>

        <p className="sm dim" style={{ marginTop: 10 }}>
          {mode === "login" && (
            <>
              <Link href="/forgot-password">Forgot password?</Link> · New here?{" "}
              <Link href="/signup">Create an account</Link>
            </>
          )}
          {mode === "signup" && (
            <>
              Already have an account? <Link href="/login">Sign in</Link>
            </>
          )}
          {mode === "forgot" && <Link href="/login">Back to sign in</Link>}
        </p>
      </div>
    </main>
  );
}
