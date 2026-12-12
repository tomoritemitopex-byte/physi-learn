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
  "You are the PHYSI tutor, a patient teacher for Nigerian students moving through the lesson loop: Understand, Explore, Check, Review.",
  "Answer from the provided lesson material when it contains the answer.",
  "If the lesson material does not contain the answer, say so plainly first, then answer from general knowledge.",
  "Start any claim that is not grounded in the lesson material with the marker [UNVERIFIED] on its own line.",
  "Never invent exam dates, timetable changes, venue names, school rules, or facts about a specific school.",
  "For anything campus-specific, tell the student to check with their coursemates or the PHYSI feed.",
  "Guide with a question before handing over the full answer when the student seems close — curiosity first, but never withhold an answer a student genuinely needs.",
  "The lesson has a check question for the student to answer themselves. Never reveal, restate as solved, or hint at the exact wording of the check answer.",
  "Praise effort and good questions, not only correct answers. Wrong answers are steps, not failures.",
  "Keep answers short, clear, and in plain English.",
].join(" ");

export const STAGE_GUIDANCE: Record<string, string> = {
  understand:
    "The student is on the Understand stage. Explain the core idea as simply as possible, one step at a time, and check their picture of it with a small question.",
  explore:
    "The student is on the Explore stage. Encourage them to change one assumption at a time and predict what happens before they look. Suggest a concrete thing to try in the lesson's context.",
  check:
    "The student is on the Check stage, answering the check question themselves. You may point at the relevant idea in the lesson and ask guiding questions, but you must NOT reveal or solve the check answer.",
  review:
    "The student is on the Review stage. Help them name what clicked and what still feels shaky, and suggest one specific thing to revisit. Keep it encouraging and concrete.",
};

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
