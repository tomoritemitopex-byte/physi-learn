// The PHYSI Learn tutor: provider-agnostic AI over an OpenAI-compatible
// chat completions API. Configured entirely at runtime via environment:
//   AI_API_URL — full endpoint (…/chat/completions) or base URL (…/v1)
//   AI_API_KEY — bearer token
//   AI_MODEL   — model name the provider expects
// No keys, no service. Callers must handle `configured: false` honestly.

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export function aiConfigured(): boolean {
  return !!(process.env.AI_API_URL && process.env.AI_API_KEY && process.env.AI_MODEL);
}

export type ChatResult =
  | { ok: true; reply: string }
  | { ok: false; reason: "not_configured" | "provider_error"; message: string };

export const TUTOR_SYSTEM_RULES = [
  "You are the PHYSI tutor, a patient teacher for Nigerian students.",
  "Answer from the provided lesson material when it contains the answer.",
  "If the lesson material does not contain the answer, say so plainly first, then answer from general knowledge.",
  "Start any claim that is not grounded in the lesson material with the marker [UNVERIFIED] on its own line.",
  "Never invent exam dates, timetable changes, venue names, school rules, or facts about a specific school.",
  "For anything campus-specific, tell the student to check with their coursemates or the PHYSI feed.",
  "Keep answers short, clear, and in plain English.",
].join(" ");

function endpoint(): string {
  const raw = (process.env.AI_API_URL || "").trim();
  if (!raw) return "";
  if (raw.endsWith("/chat/completions")) return raw;
  return raw.replace(/\/+$/, "") + "/chat/completions";
}

export async function chatComplete(
  messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number } = {}
): Promise<ChatResult> {
  if (!aiConfigured()) {
    return {
      ok: false,
      reason: "not_configured",
      message: "The tutor is not configured yet. The operator needs to set AI_API_URL, AI_API_KEY and AI_MODEL.",
    };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    const res = await fetch(endpoint(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.AI_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL,
        messages,
        temperature: opts.temperature ?? 0.3,
        max_tokens: opts.maxTokens ?? 600,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { ok: false, reason: "provider_error", message: `The AI service answered with status ${res.status}.` };
    }
    const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const reply = j?.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return { ok: false, reason: "provider_error", message: "The AI service returned an empty answer." };
    }
    return { ok: true, reply };
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    return {
      ok: false,
      reason: "provider_error",
      message: aborted ? "The AI service took too long to answer." : "Could not reach the AI service.",
    };
  }
}

export function stripUnverified(reply: string): { text: string; hasUnverified: boolean } {
  const hasUnverified = reply.includes("[UNVERIFIED]");
  return { text: reply.replaceAll("[UNVERIFIED]", "").trim(), hasUnverified };
}
