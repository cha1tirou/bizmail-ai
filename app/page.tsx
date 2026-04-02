"use client";

import { useState, useEffect } from "react";

const SCENES = [
  { value: "request", label: "依頼" },
  { value: "thanks", label: "お礼" },
  { value: "apology", label: "謝罪" },
  { value: "decline", label: "お断り" },
  { value: "followup", label: "フォローアップ" },
  { value: "confirm", label: "確認" },
] as const;

const TONES = [
  { value: "polite", label: "丁寧" },
  { value: "standard", label: "標準" },
  { value: "soft", label: "やわらかめ" },
] as const;

interface GenerateResult {
  subject: string;
  body: string;
  remaining: number;
}

export default function Home() {
  const [scene, setScene] = useState("request");
  const [tone, setTone] = useState("standard");
  const [userInput, setUserInput] = useState("");
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/generate")
      .then((res) => res.json())
      .then((data: { remaining: number }) => setRemaining(data.remaining))
      .catch(() => {});
  }, []);

  async function handleGenerate() {
    if (!userInput.trim()) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scene, tone, userInput }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "エラーが発生しました。");
        return;
      }

      setResult(data);
      setRemaining(data.remaining);
    } catch {
      setError("通信エラーが発生しました。");
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy(text: string, field: string) {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  }

  return (
    <div className="flex flex-col flex-1 items-center bg-zinc-50/50">
      <header className="w-full border-b border-zinc-200 bg-white">
        <div className="mx-auto max-w-2xl px-4 py-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold tracking-tight text-zinc-900">
            ビジネスメールAI
          </h1>
          {remaining !== null && (
            <span className="text-sm text-zinc-500">
              本日あと<span className="font-medium text-indigo-600">{remaining}</span>回
            </span>
          )}
        </div>
      </header>

      <main className="w-full max-w-2xl mx-auto px-4 py-8 flex flex-col gap-6">
        {/* Scene */}
        <section>
          <label className="block text-sm font-medium text-zinc-700 mb-2">
            シーン
          </label>
          <div className="flex flex-wrap gap-2">
            {SCENES.map((s) => (
              <button
                key={s.value}
                onClick={() => setScene(s.value)}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  scene === s.value
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white text-zinc-600 border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </section>

        {/* Tone */}
        <section>
          <label className="block text-sm font-medium text-zinc-700 mb-2">
            トーン
          </label>
          <div className="flex gap-2">
            {TONES.map((t) => (
              <button
                key={t.value}
                onClick={() => setTone(t.value)}
                className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  tone === t.value
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-white text-zinc-600 border border-zinc-200 hover:border-zinc-300 hover:text-zinc-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        {/* Input */}
        <section>
          <label className="block text-sm font-medium text-zinc-700 mb-2">
            伝えたいこと
          </label>
          <textarea
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder="伝えたいことをメモ書きで入力..."
            rows={5}
            maxLength={1000}
            className="w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-colors resize-none"
          />
          <div className="mt-1 text-right text-xs text-zinc-400">
            {userInput.length}/1000
          </div>
        </section>

        {/* Generate button */}
        <button
          onClick={handleGenerate}
          disabled={loading || !userInput.trim()}
          className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg
                className="animate-spin h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              生成中...
            </span>
          ) : (
            "メールを生成"
          )}
        </button>

        {/* Error */}
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="flex flex-col gap-4">
            {/* Subject */}
            <div className="rounded-lg border border-zinc-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-50 border-b border-zinc-200">
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  件名
                </span>
                <button
                  onClick={() => handleCopy(result.subject, "subject")}
                  className="text-xs text-indigo-600 hover:text-indigo-700 font-medium transition-colors"
                >
                  {copiedField === "subject" ? "コピー済み" : "コピー"}
                </button>
              </div>
              <div className="px-4 py-3 text-sm text-zinc-900">
                {result.subject}
              </div>
            </div>

            {/* Body */}
            <div className="rounded-lg border border-zinc-200 bg-white overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-50 border-b border-zinc-200">
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  本文
                </span>
                <button
                  onClick={() => handleCopy(result.body, "body")}
                  className="text-xs text-indigo-600 hover:text-indigo-700 font-medium transition-colors"
                >
                  {copiedField === "body" ? "コピー済み" : "コピー"}
                </button>
              </div>
              <div className="px-4 py-3 text-sm text-zinc-900 whitespace-pre-wrap leading-relaxed">
                {result.body}
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto w-full border-t border-zinc-200 bg-white">
        <div className="mx-auto max-w-2xl px-4 py-4 text-center text-xs text-zinc-400">
          Powered by Claude AI
        </div>
      </footer>
    </div>
  );
}
