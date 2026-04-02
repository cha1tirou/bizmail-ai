import Anthropic from "@anthropic-ai/sdk";
import type { NextRequest } from "next/server";

const DAILY_LIMIT = 10;

// In-memory rate limit store: IP -> { count, resetDate }
const rateLimitStore = new Map<
  string,
  { count: number; resetDate: string }
>();

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function checkRateLimit(ip: string): { allowed: boolean; remaining: number } {
  const today = new Date().toISOString().slice(0, 10);
  const entry = rateLimitStore.get(ip);

  if (!entry || entry.resetDate !== today) {
    rateLimitStore.set(ip, { count: 1, resetDate: today });
    return { allowed: true, remaining: DAILY_LIMIT - 1 };
  }

  if (entry.count >= DAILY_LIMIT) {
    return { allowed: false, remaining: 0 };
  }

  entry.count++;
  return { allowed: true, remaining: DAILY_LIMIT - entry.count };
}

function getRemainingCount(ip: string): number {
  const today = new Date().toISOString().slice(0, 10);
  const entry = rateLimitStore.get(ip);
  if (!entry || entry.resetDate !== today) return DAILY_LIMIT;
  return Math.max(0, DAILY_LIMIT - entry.count);
}

const SCENES: Record<string, string> = {
  request: "依頼",
  thanks: "お礼",
  apology: "謝罪",
  decline: "お断り",
  followup: "フォローアップ",
  confirm: "確認",
};

const TONES: Record<string, string> = {
  polite: "丁寧",
  standard: "標準",
  soft: "やわらかめ",
};

const anthropic = new Anthropic();

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const { allowed, remaining } = checkRateLimit(ip);

  if (!allowed) {
    return Response.json(
      { error: "本日の利用回数上限（10回）に達しました。明日またお試しください。", remaining: 0 },
      { status: 429 }
    );
  }

  let body: { scene: string; tone: string; userInput: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "不正なリクエストです。" }, { status: 400 });
  }

  const { scene, tone, userInput } = body;

  if (!scene || !tone || !userInput) {
    return Response.json(
      { error: "必須パラメータが不足しています。" },
      { status: 400 }
    );
  }

  if (!SCENES[scene] || !TONES[tone]) {
    return Response.json(
      { error: "無効なシーンまたはトーンです。" },
      { status: 400 }
    );
  }

  if (userInput.length > 1000) {
    return Response.json(
      { error: "入力は1000文字以内でお願いします。" },
      { status: 400 }
    );
  }

  const prompt = `あなたは日本語のビジネスコミュニケーションの専門家です。
以下の条件でビジネスメールを作成してください。

シーン：${SCENES[scene]}
トーン：${TONES[tone]}
伝えたいこと：${userInput}

要件：
- 件名と本文を分けて出力する
- 自然で読みやすい日本語敬語を使う
- 過剰な敬語や回りくどい表現を避ける
- 本文は200〜400字程度が目安
- 必ずJSON形式で出力: {"subject": "件名", "body": "本文"}
- JSON以外のテキストは出力しない`;

  try {
    const message = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });

    const text =
      message.content[0].type === "text" ? message.content[0].text : "";

    // Extract JSON from response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return Response.json(
        { error: "メール生成に失敗しました。もう一度お試しください。" },
        { status: 500 }
      );
    }

    const result = JSON.parse(jsonMatch[0]) as {
      subject: string;
      body: string;
    };

    return Response.json({
      subject: result.subject,
      body: result.body,
      remaining,
    });
  } catch (error) {
    console.error("Anthropic API error:", error);
    return Response.json(
      { error: "メール生成中にエラーが発生しました。しばらく経ってからお試しください。" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  return Response.json({ remaining: getRemainingCount(ip) });
}
