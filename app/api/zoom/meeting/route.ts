import { NextResponse } from "next/server";
import { ZoomCallError, prepareZoomCall, zoomCallErrorResponse } from "@/lib/server/zoom-call";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ZoomCallError("Invalid Zoom call request.", 400);
    }

    if (!body || typeof body !== "object") {
      throw new ZoomCallError("Invalid Zoom call request.", 400);
    }
    const data = body as Record<string, unknown>;
    if (
      (data.action !== "create" && data.action !== "join") ||
      typeof data.chatId !== "string" ||
      !data.chatId ||
      data.chatId.length > 200 ||
      data.chatId.includes("/")
    ) {
      throw new ZoomCallError("Invalid Zoom call request.", 400);
    }
    if (data.action === "join" && typeof data.inviteText !== "string") {
      throw new ZoomCallError("The Zoom invitation is missing.", 400);
    }

    const session = await prepareZoomCall(request, {
      action: data.action,
      chatId: data.chatId,
      ...(typeof data.inviteText === "string" ? { inviteText: data.inviteText } : {}),
    });
    return NextResponse.json(session, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return zoomCallErrorResponse(error);
  }
}
