import { NextRequest, NextResponse } from "next/server";
import { verifySlackRequest } from "@/lib/slack";
import { detectProgress } from "@/lib/detector";
import {
  recordProgress,
  getUserProgress,
  getAllProgress,
  deleteUserTitle,
} from "@/lib/storage";

export async function POST(req: NextRequest) {
  const body = await req.text();

  if (!(await verifySlackRequest(body, req.headers))) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  const params = new URLSearchParams(body);
  const command = params.get("command") ?? "";
  const text = params.get("text")?.trim() ?? "";
  const userId = params.get("user_id") ?? "";

  switch (command) {
    case "/현황":
      return handleShowAll();
    case "/내기록":
      return handleMyProgress(userId);
    case "/기록":
      return handleRecord(userId, text);
    case "/삭제":
      return handleDelete(userId, text);
    default:
      return slackResponse(`알 수 없는 명령어: ${command}`);
  }
}

async function handleShowAll() {
  const rows = await getAllProgress();
  if (rows.length === 0) {
    return slackResponse("아직 기록된 독서 현황이 없어요.");
  }

  // Group by user
  const byUser = new Map<string, { title: string; number: number; unit: string }[]>();
  for (const row of rows) {
    const list = byUser.get(row.userId) ?? [];
    list.push({
      title: row.title,
      number: row.record.number,
      unit: row.record.unit,
    });
    byUser.set(row.userId, list);
  }

  const lines = ["*📚 전체 독서 현황*", ""];
  for (const [uid, items] of byUser) {
    lines.push(`<@${uid}>`);
    for (const item of items) {
      lines.push(`  • ${item.title} ${item.number}${item.unit}`);
    }
    lines.push("");
  }

  return slackResponse(lines.join("\n"));
}

async function handleMyProgress(userId: string) {
  const rows = await getUserProgress(userId);
  if (rows.length === 0) {
    return slackResponse(
      "아직 기록된 독서 현황이 없어요.\n채널에 `아인 9권` 같은 메시지를 남기면 자동으로 기록됩니다!"
    );
  }

  const lines = ["*📚 내 독서 현황*", ""];
  for (const row of rows) {
    lines.push(`• ${row.title} ${row.record.number}${row.record.unit}`);
  }
  lines.push("");
  lines.push("_삭제하려면_ `/삭제 [만화제목]`");

  return slackResponse(lines.join("\n"));
}

async function handleRecord(userId: string, text: string) {
  if (!text) {
    return slackResponse("사용법: `/기록 아인 9권`");
  }

  const entries = detectProgress(text);
  if (entries.length === 0) {
    return slackResponse(
      "인식할 수 없는 형식이에요.\n예시: `/기록 아인 9권`, `/기록 원피스 120화`"
    );
  }

  const recorded: string[] = [];
  for (const entry of entries) {
    await recordProgress(userId, entry.title, entry.number, entry.unit, entry.date);
    recorded.push(`${entry.title} ${entry.number}${entry.unit}`);
  }

  return slackResponse(`✅ 기록 완료! ${recorded.join(", ")}`);
}

async function handleDelete(userId: string, title: string) {
  if (!title) {
    return slackResponse("사용법: `/삭제 아인`");
  }

  const deleted = await deleteUserTitle(userId, title);
  if (deleted) {
    return slackResponse(`\`${title}\` 기록을 삭제했어요.`);
  }
  return slackResponse(`\`${title}\` 기록을 찾을 수 없어요.`);
}

function slackResponse(text: string) {
  // response_type: "ephemeral" = only visible to the user who triggered
  return NextResponse.json({ response_type: "ephemeral", text });
}
