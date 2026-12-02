import "server-only";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type Auth, type UserRecord } from "firebase-admin/auth";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";

export class EmailOtpError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

let firebaseAuth: Auth | null = null;
let otpStore: SupabaseClient | null = null;

function getFirebaseAdminAuth(): Auth {
  if (firebaseAuth) return firebaseAuth;
  const projectId =
    process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new EmailOtpError("Email verification is not configured on the server.", 503);
  }

  try {
    const app =
      getApps().find((candidate) => candidate.name === "nestmate-email-otp") ??
      initializeApp(
        { credential: cert({ projectId, clientEmail, privateKey }) },
        "nestmate-email-otp"
      );
    firebaseAuth = getAuth(app);
    return firebaseAuth;
  } catch {
    throw new EmailOtpError("Firebase email verification is not available.", 503);
  }
}

export async function getEmailOtpUser(request: Request): Promise<{
  auth: Auth;
  user: UserRecord;
  email: string;
}> {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) throw new EmailOtpError("Sign in to verify your email.", 401);

  const adminAuth = getFirebaseAdminAuth();
  let uid: string;
  try {
    ({ uid } = await adminAuth.verifyIdToken(token));
  } catch {
    throw new EmailOtpError("Your session has expired. Sign in again.", 401);
  }

  let user: UserRecord;
  try {
    user = await adminAuth.getUser(uid);
  } catch {
    throw new EmailOtpError("Could not load your Firebase account.", 503);
  }
  if (user.disabled || !user.email) {
    throw new EmailOtpError("This account cannot verify an email address.", 403);
  }
  return { auth: adminAuth, user, email: user.email };
}

export function getEmailOtpStore(): SupabaseClient {
  if (otpStore) return otpStore;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new EmailOtpError("Email verification storage is not configured on the server.", 503);
  }

  try {
    otpStore = createClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    return otpStore;
  } catch {
    throw new EmailOtpError("Email verification storage is not available.", 503);
  }
}

export function hashEmailOtp(uid: string, email: string, code: string): string {
  const secret = process.env.EMAIL_OTP_SECRET;
  if (!secret || secret.length < 32) {
    throw new EmailOtpError("Email verification is not configured on the server.", 503);
  }
  return createHmac("sha256", secret)
    .update(`${uid}:${email.toLowerCase()}:${code}`)
    .digest("hex");
}

export function getEmailDeliveryConfig(): { apiKey: string; from: string } {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    throw new EmailOtpError("Email delivery is not configured on the server.", 503);
  }
  return { apiKey, from };
}

export function emailOtpErrorResponse(error: unknown, fallback: string): NextResponse {
  if (error instanceof EmailOtpError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } }
    );
  }
  console.error(fallback, error);
  return NextResponse.json(
    { error: fallback },
    { status: 500, headers: { "Cache-Control": "no-store" } }
  );
}
