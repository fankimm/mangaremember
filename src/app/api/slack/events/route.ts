import { NextRequest, NextResponse } from "next/server";
import { verifySlackRequest, addReaction } from "@/lib/slack";
import { detectProgress } from "@/lib/detector";
import { recordProgress } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const body = await req.text();

  console.log("[events] received request");

  // Verify Slack signature
  if (!(await verifySlackRequest(body, req.headers))) {
    console.log("[events] signature verification failed");
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(body);
  console.log("[events] type:", payload.type);

  // Handle Slack URL verification challenge
  if (payload.type === "url_verification") {
    return NextResponse.json({ challenge: payload.challenge });
  }

  // Respond immediately, then process in background
  // Slack requires 200 within 3 seconds
  if (payload.type === "event_callback") {
    const event = payload.event;
    console.log("[events] event type:", event.type, "subtype:", event.subtype, "text:", event.text);

    // Only handle regular user messages (no bots, no edits)
    if (
      event.type === "message" &&
      !event.subtype &&
      event.user &&
      event.text
    ) {
      const entries = detectProgress(event.text);
      console.log("[events] detected entries:", entries.length);

      if (entries.length > 0) {
        let newCount = 0;

        for (const entry of entries) {
          const wasNew = await recordProgress(
            event.user,
            entry.title,
            entry.number,
            entry.unit,
            entry.date
          );
          if (wasNew) newCount++;
        }

        console.log("[events] recorded:", newCount, "new entries");

        if (newCount > 0) {
          addReaction(event.channel, event.ts).catch((err) => {
            console.error("[events] reaction error:", err);
          });
        }
      }
    }
  }

  return NextResponse.json({ ok: true });
}
