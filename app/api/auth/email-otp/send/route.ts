import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import {
  emailOtpErrorResponse,
  EmailOtpError,
  getEmailDeliveryConfig,
  getEmailOtpStore,
  getEmailOtpUser,
  hashEmailOtp,
} from "@/lib/server/email-otp";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { user, email } = await getEmailOtpUser(request);
    if (user.emailVerified) {
      throw new EmailOtpError("This email is already verified.", 409);
    }

    const { apiKey, from } = getEmailDeliveryConfig();
    const store = getEmailOtpStore();
    const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
    const { data: issued, error } = await store.rpc("issue_email_otp_challenge", {
      p_firebase_uid: user.uid,
      p_code_hash: hashEmailOtp(user.uid, email, code),
    });
    if (error) {
      console.error("Could not store email OTP challenge", error);
      throw new EmailOtpError("Email verification is temporarily unavailable.", 503);
    }
    if (issued !== true) {
      return NextResponse.json(
        { error: "Wait 60 seconds before requesting another code." },
        { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "60" } }
      );
    }

    let delivery: Response;
    try {
      delivery = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [email],
          subject: "Your NestMate verification code",
          text: `Your NestMate verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
          html: `<p>Your NestMate verification code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:8px">${code}</p><p>This code expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
        }),
      });
    } catch (error) {
      const { error: clearError } = await store.rpc("clear_email_otp_challenge", {
        p_firebase_uid: user.uid,
      });
      if (clearError) console.error("Could not clear undelivered email OTP", clearError);
      console.error("Resend email delivery request failed", error);
      throw new EmailOtpError("Could not send the verification email. Try again shortly.", 502);
    }

    if (!delivery.ok) {
      const { error: clearError } = await store.rpc("clear_email_otp_challenge", {
        p_firebase_uid: user.uid,
      });
      if (clearError) console.error("Could not clear undelivered email OTP", clearError);
      console.error("Resend rejected an email OTP request", { status: delivery.status });
      throw new EmailOtpError(
        "Could not send the verification email. Check the email service settings.",
        502
      );
    }

    return NextResponse.json(
      { sent: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return emailOtpErrorResponse(error, "Could not send the verification email.");
  }
}
