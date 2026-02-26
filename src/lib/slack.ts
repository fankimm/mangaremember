/**
 * Slack utilities: request verification and API helpers.
 */

import crypto from "crypto";

const signingSecret = process.env.SLACK_SIGNING_SECRET!;
const botToken = process.env.SLACK_BOT_TOKEN!;

export async function verifySlackRequest(
  body: string,
  headers: Headers
): Promise<boolean> {
  const timestamp = headers.get("x-slack-request-timestamp");
  const signature = headers.get("x-slack-signature");

  if (!timestamp || !signature) return false;

  // Reject requests older than 5 minutes
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parseInt(timestamp)) > 300) return false;

  const sigBasestring = `v0:${timestamp}:${body}`;
  const mySignature =
    "v0=" +
    crypto
      .createHmac("sha256", signingSecret)
      .update(sigBasestring)
      .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(mySignature),
    Buffer.from(signature)
  );
}

export async function slackApi(
  method: string,
  body: Record<string, unknown>
): Promise<unknown> {
  const res = await fetch(`https://slack.com/api/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${botToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function addReaction(
  channel: string,
  timestamp: string,
  emoji = "books"
): Promise<void> {
  await slackApi("reactions.add", {
    channel,
    timestamp,
    name: emoji,
  });
}

export async function postEphemeral(
  channel: string,
  user: string,
  text: string
): Promise<void> {
  await slackApi("chat.postEphemeral", { channel, user, text });
}
