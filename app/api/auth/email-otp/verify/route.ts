import { NextResponse } from "next/server";
import {
  emailOtpErrorResponse,
  EmailOtpError,
  getEmailOtpStore,
  getEmailOtpUser,
  hashEmailOtp,
} from "@/lib/server/email-otp";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { auth, user, email } = await getEmailOtpUser(request);
    if (user.emailVerified) return NextResponse.json({ verified: true });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new EmailOtpError("Enter the 6-digit verification code.", 400);
    }
    const code =
      typeof body === "object" && body !== null && "code" in body && typeof body.code === "string"
        ? body.code
        : "";
    if (!/^\d{6}$/.test(code)) {
      throw new EmailOtpError("Enter the 6-digit verification code.", 400);
    }

    const store = getEmailOtpStore();
    const { data: result, error } = await store.rpc("verify_email_otp_challenge", {
      p_firebase_uid: user.uid,
      p_code_hash: hashEmailOtp(user.uid, email, code),
    });
    if (error) {
      console.error("Could not verify email OTP challenge", error);
      throw new EmailOtpError("Email verification is temporarily unavailable.", 503);
    }

    if (result !== "verified") {
      const messages: Record<string, { error: string; status: number }> = {
        invalid: { error: "That code is incorrect. Check it and try again.", status: 400 },
        expired: { error: "That code has expired. Request a new one.", status: 410 },
        missing: { error: "No active code was found. Request a new one.", status: 410 },
        locked: { error: "Too many incorrect attempts. Request a new code.", status: 429 },
      };
      const response = messages[result] ?? {
        error: "Email verification is temporarily unavailable.",
        status: 503,
      };
      return NextResponse.json(
        { error: response.error },
        { status: response.status, headers: { "Cache-Control": "no-store" } }
      );
    }

    try {
      await auth.updateUser(user.uid, { emailVerified: true });
    } catch (error) {
      console.error("Firebase could not mark the verified email", error);
      throw new EmailOtpError(
        "The code was accepted, but Firebase could not update the account.",
        503
      );
    }

    return NextResponse.json(
      { verified: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return emailOtpErrorResponse(error, "Could not verify the email code.");
  }
}
