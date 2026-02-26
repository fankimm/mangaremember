import { NextRequest, NextResponse } from "next/server";
import { verifySlackRequest, addReaction } from "@/lib/slack";
import { detectProgress } from "@/lib/detector";
import { recordProgress } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const body = await req.text();

  // Verify Slack signature
  if (!(await verifySlackRequest(body, req.headers))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(body);

  // Handle Slack URL verification challenge
  if (payload.type === "url_verification") {
    return NextResponse.json({ challenge: payload.challenge });
  }

  // Handle event callbacks
  if (payload.type === "event_callback") {
    const event = payload.event;

    // Only handle regular user messages (no bots, no edits)
    if (
      event.type === "message" &&
      !event.subtype &&
      event.user &&
      event.text
    ) {
      const entries = detectProgress(event.text);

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

        if (newCount > 0) {
          // Add emoji reaction as confirmation (fire-and-forget)
          addReaction(event.channel, event.ts).catch(() => {});
        }
      }
    }
  }

  return NextResponse.json({ ok: true });
}
