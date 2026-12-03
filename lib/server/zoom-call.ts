import "server-only";
import { createHmac } from "node:crypto";
import { getFirestore } from "firebase-admin/firestore";
import { EmailOtpError, getEmailOtpUser } from "@/lib/server/email-otp";

const VIDEO_CALL_INVITE_PREFIX = "__nestmate_video_call__:zoom:";

export class ZoomCallError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new ZoomCallError(
      "Zoom calling is not configured yet. Ask the site administrator to complete Zoom setup.",
      503
    );
  }
  return value;
}

function getMeetingSdkCredentials() {
  return {
    clientId: requiredEnv("ZOOM_MEETING_SDK_CLIENT_ID"),
    clientSecret: requiredEnv("ZOOM_MEETING_SDK_CLIENT_SECRET"),
  };
}

function generateMeetingSignature(meetingNumber: string, clientId: string, clientSecret: string) {
  const issuedAt = Math.floor(Date.now() / 1000) - 30;
  const expiresAt = issuedAt + 2 * 60 * 60;
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    appKey: clientId,
    mn: meetingNumber,
    role: 0,
    iat: issuedAt,
    exp: expiresAt,
    tokenExp: expiresAt,
  })}`;
  const signature = createHmac("sha256", clientSecret).update(unsigned).digest("base64url");
  return `${unsigned}.${signature}`;
}

async function getZoomAccessToken(): Promise<string> {
  const accountId = requiredEnv("ZOOM_S2S_ACCOUNT_ID");
  const clientId = requiredEnv("ZOOM_S2S_CLIENT_ID");
  const clientSecret = requiredEnv("ZOOM_S2S_CLIENT_SECRET");
  const tokenUrl = new URL("https://zoom.us/oauth/token");
  tokenUrl.searchParams.set("grant_type", "account_credentials");
  tokenUrl.searchParams.set("account_id", accountId);

  let response: Response;
  try {
    response = await fetch(tokenUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      },
      cache: "no-store",
    });
  } catch (error) {
    console.error("Could not reach Zoom OAuth", error);
    throw new ZoomCallError("Could not connect to Zoom. Please try again.", 502);
  }

  const result: unknown = await response.json().catch(() => null);
  if (!response.ok || !result || typeof result !== "object" || !("access_token" in result)) {
    console.error("Zoom OAuth token request failed", { status: response.status });
    throw new ZoomCallError("Zoom authorization failed. Check the server-to-server OAuth setup.", 502);
  }
  const accessToken = result.access_token;
  if (typeof accessToken !== "string" || !accessToken) {
    throw new ZoomCallError("Zoom did not return an access token.", 502);
  }
  return accessToken;
}

async function createZoomMeeting(): Promise<{ meetingNumber: string; password: string }> {
  const accessToken = await getZoomAccessToken();
  const hostUserId = requiredEnv("ZOOM_HOST_USER_ID");

  let response: Response;
  try {
    response = await fetch(
      `https://api.zoom.us/v2/users/${encodeURIComponent(hostUserId)}/meetings`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          topic: "NestMate video call",
          type: 1,
          settings: {
            join_before_host: true,
            waiting_room: false,
          },
        }),
        cache: "no-store",
      }
    );
  } catch (error) {
    console.error("Could not reach Zoom meeting API", error);
    throw new ZoomCallError("Could not create a Zoom meeting. Please try again.", 502);
  }

  const result: unknown = await response.json().catch(() => null);
  if (!response.ok || !result || typeof result !== "object" || !("id" in result)) {
    console.error("Zoom meeting creation failed", { status: response.status });
    throw new ZoomCallError("Zoom could not create the meeting. Check the Zoom host and meeting scope.", 502);
  }
  const meetingNumber = String(result.id);
  const password = "password" in result && typeof result.password === "string"
    ? result.password
    : "";
  if (!/^\d{9,12}$/.test(meetingNumber)) {
    throw new ZoomCallError("Zoom returned an invalid meeting number.", 502);
  }
  return { meetingNumber, password };
}

function parseZoomInvite(text: string): { meetingNumber: string; password: string } | null {
  if (!text.startsWith(VIDEO_CALL_INVITE_PREFIX)) return null;
  const payload = text.slice(VIDEO_CALL_INVITE_PREFIX.length);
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

export async function prepareZoomCall(
  request: Request,
  input: { action: "create" | "join"; chatId: string; inviteText?: string }
) {
  const { auth, user } = await getEmailOtpUser(request);
  const { clientId, clientSecret } = getMeetingSdkCredentials();
  const firestore = getFirestore(auth.app);
  const chatRef = firestore.collection("chats").doc(input.chatId);
  const chatSnapshot = await chatRef.get();
  const chat = chatSnapshot.data();
  const participants = chat?.participants;
  if (!chatSnapshot.exists || !Array.isArray(participants) || participants.length !== 2) {
    throw new ZoomCallError("This conversation is not available for Zoom calls.", 404);
  }
  if (!participants.includes(user.uid)) {
    throw new ZoomCallError("You cannot start a call in this conversation.", 403);
  }

  const peerUid = participants.find((uid: unknown) => typeof uid === "string" && uid !== user.uid);
  if (typeof peerUid !== "string") {
    throw new ZoomCallError("This conversation has no other participant.", 400);
  }
  const [blockedByMe, blockedByPeer] = await Promise.all([
    firestore.doc(`users/${user.uid}/blockedUsers/${peerUid}`).get(),
    firestore.doc(`users/${peerUid}/blockedUsers/${user.uid}`).get(),
  ]);
  if (blockedByMe.exists || blockedByPeer.exists) {
    throw new ZoomCallError("Calls are unavailable while blocking is active between these accounts.", 403);
  }

  let meeting: { meetingNumber: string; password: string };
  if (input.action === "create") {
    meeting = await createZoomMeeting();
    await chatRef.collection("zoomCalls").doc(meeting.meetingNumber).create({
      meetingNumber: meeting.meetingNumber,
      password: meeting.password,
      createdBy: user.uid,
      createdAt: Date.now(),
    });
  } else {
    const invite = input.inviteText ? parseZoomInvite(input.inviteText) : null;
    if (!invite) {
      throw new ZoomCallError("This Zoom invitation is invalid. Ask for a new call invite.", 400);
    }
    const inviteSnapshot = await chatRef
      .collection("messages")
      .where("text", "==", input.inviteText)
      .limit(1)
      .get();
    if (inviteSnapshot.empty) {
      throw new ZoomCallError("This Zoom invitation is no longer available.", 404);
    }
    const invitation = inviteSnapshot.docs[0].data();
    const callSnapshot = await chatRef.collection("zoomCalls").doc(invite.meetingNumber).get();
    const call = callSnapshot.data();
    if (
      !callSnapshot.exists ||
      !call ||
      call.meetingNumber !== invite.meetingNumber ||
      call.password !== invite.password ||
      call.createdBy !== invitation.senderUid
    ) {
      throw new ZoomCallError("This Zoom invitation is invalid or has expired.", 404);
    }
    meeting = invite;
  }

  const participantInfo = chat?.participantInfo;
  const profileName =
    participantInfo && typeof participantInfo === "object" && user.uid in participantInfo
      ? participantInfo[user.uid]?.name
      : undefined;
  const userName =
    (typeof profileName === "string" && profileName.trim()) ||
    user.displayName?.trim() ||
    user.email?.split("@")[0] ||
    "NestMate member";

  return {
    ...meeting,
    sdkKey: clientId,
    signature: generateMeetingSignature(meeting.meetingNumber, clientId, clientSecret),
    userName,
  };
}

export function zoomCallErrorResponse(error: unknown): Response {
  if (error instanceof ZoomCallError) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (error instanceof EmailOtpError) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } }
    );
  }
  console.error("Could not prepare Zoom call", error);
  return Response.json(
    { error: "Could not prepare the Zoom call. Please try again." },
    { status: 500, headers: { "Cache-Control": "no-store" } }
  );
}
