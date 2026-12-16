// PHYSI Learn prototype: pure projections only. Not an auth boundary or persistence layer.
// Caller MUST derive actor from session, validate commands and apply DB tenant guards.
export type Evidence = 'observed' | 'self_reported' | 'tutor_inferred' | 'independently_verified';
export type EventType = 'session.progressed' | 'question.asked' | 'check.evaluated' | 'concept.revisited';
export type LearningEvent = Readonly<{
  id: string; learnerId: string; type: EventType; lessonId: string;
  sessionId: string; occurredAt: string; idempotencyKey: string;
  evidence: Evidence; data: Readonly<{ fromStage?: string; toStage?: string; outcome?: 'correct' | 'partial' | 'incorrect' | 'ungraded' }>;
}>;
const types = new Set<string>(['session.progressed', 'question.asked', 'check.evaluated', 'concept.revisited']);
const evidenceLevels = new Set<string>(['observed', 'self_reported', 'tutor_inferred', 'independently_verified']);
const stages = new Set<string>(['Understand', 'Explore', 'Check', 'Review']);
export function learnerEvents(events: readonly LearningEvent[], actor: string): LearningEvent[] {
  if (!actor) return [];
  const seenIds = new Set<string>();
  const seenKeys = new Set<string>();
  return events.filter(e => {
    if (e.learnerId !== actor || !e.id || !e.lessonId || !e.sessionId || !e.idempotencyKey) return false;
    if (!types.has(e.type) || !evidenceLevels.has(e.evidence) || !Number.isFinite(Date.parse(e.occurredAt))) return false;
    if (!e.data || typeof e.data !== 'object' || Array.isArray(e.data)) return false;
    const fields = Object.keys(e.data);
    if (fields.some(field => !['fromStage','toStage','outcome'].includes(field))) return false;
    if (e.type === 'session.progressed' && (!stages.has(e.data.fromStage ?? '') || !stages.has(e.data.toStage ?? ''))) return false;
    const key = e.learnerId + ':' + e.idempotencyKey;
    if (seenIds.has(e.id) || seenKeys.has(key)) return false;
    seenIds.add(e.id);
    seenKeys.add(key);
    return true;
  });
}
export function projectArtifact(events: readonly LearningEvent[], actor: string) {
  const eligible = learnerEvents(events, actor).filter(e =>
    (e.type === 'session.progressed' && e.data.fromStage !== e.data.toStage) ||
    e.type === 'question.asked' || e.type === 'concept.revisited'
  );
  const n = eligible.length;
  // Demonstration thresholds, NOT verified mastery; approval required before production.
  const state: 'seeded' | 'developing' | 'evolved' = n >= 5 ? 'evolved' : n >= 2 ? 'developing' : 'seeded';
  return { state, activityCount: n, triggerIds: eligible.map(e => e.id) };
}
export type Relic = Readonly<{
  id: string; learnerId: string; title: string; evidence: Evidence;
  triggerIds: readonly string[]; status: 'candidate' | 'reviewed' | 'preserved' | 'dismissed';
}>;
export function preserveRelic(relic: Relic, actor: string, confirmed: boolean): Relic {
  if (!actor || relic.learnerId !== actor) throw new Error('Forbidden');
  if (!confirmed || relic.status !== 'reviewed') throw new Error('Review and confirmation required');
  return { ...relic, status: 'preserved' };
}
