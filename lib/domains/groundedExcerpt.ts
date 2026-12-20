// TOM-37: pure, in-memory pilot boundary. Not a storage or authorization layer.
// The API must derive learnerId from the authenticated server session, never the request body.
export type PrivateExcerpt = Readonly<{
  learnerId: string;
  section: string;
  text: string;
  consented: true;
}>;
export type GroundedResult =
  | { kind: 'grounded'; section: string; evidence: string }
  | { kind: 'unsupported'; message: string }
  | { kind: 'forbidden'; message: string };

const UNSUPPORTED = 'This source does not support an answer to that question.';
const WORD = /[a-z0-9]+/gi;
const STOP = new Set(['what','when','where','which','who','why','how','does','do','did','is','are','the','a','an','and','or','to','of','in','on','for','with','from','this','that','it','please','explain','tell','me','about']);
function terms(text: string): string[] {
  const words = (text.toLowerCase().match(WORD) ?? []);
  const found: string[] = [];
  const seen: Record<string, true> = {};
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.length > 2 && !STOP.has(w) && !seen[w]) {
      seen[w] = true;
      found.push(w);
    }
  }
  return found;
}

export function validateExcerpt(actor: string, input: unknown): PrivateExcerpt | null {
  if (!actor || !input || typeof input !== 'object' || Array.isArray(input)) return null;
  const v = input as Record<string, unknown>;
  // Caller must not be able to assert a different owner, or sneak URLs/metadata into the source.
  if (Object.keys(v).sort().join(',') !== 'consented,section,text') return null;
  if (v.consented !== true || typeof v.section !== 'string' || typeof v.text !== 'string') return null;
  const section = v.section.trim();
  const text = v.text.trim();
  if (!section || section.length > 120 || !text || text.length > 6000) return null;
  if (/https?:\/\/|www\.|(?:onedrive|sharepoint)\./i.test(text + ' ' + section)) return null;
  return { learnerId: actor, section, text, consented: true };
}

// Conservative evidence locator, not an answer generator. It may miss valid paraphrases.
// Only return a sentence from the learner's own authorized excerpt; never general knowledge.
export function locateEvidence(actor: string, excerpt: PrivateExcerpt, question: string): GroundedResult {
  if (!actor || excerpt.learnerId !== actor || excerpt.consented !== true) {
    return { kind: 'forbidden', message: 'You cannot access this source.' };
  }
  if (typeof question !== 'string' || question.trim().length < 4 || question.length > 500) {
    return { kind: 'unsupported', message: UNSUPPORTED };
  }
  const query = terms(question);
  if (!query.length) return { kind: 'unsupported', message: UNSUPPORTED };
  const sentences = excerpt.text.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
  const matches = sentences.filter(sentence => {
    const words = new Set(terms(sentence));
    return query.every(term => words.has(term));
  });
  if (!matches.length) return { kind: 'unsupported', message: UNSUPPORTED };
  return { kind: 'grounded', section: excerpt.section, evidence: matches[0] };
}

export function feedbackForCheck(correct: boolean): { stage: 'Review'; message: string } {
  return { stage: 'Review', message: correct
    ? 'Good work. Review the idea in your own words.'
    : 'Not quite yet. Revisit the cited section, then try the check again.' };
}
