// PHYSI Learn prototype: pure domain model; not wired to requests or the database.
export type Evidence = 'observed' | 'self_reported' | 'tutor_inferred' | 'independently_verified';
export type EventType = 'session.progressed' | 'question.asked' | 'check.evaluated' | 'concept.revisited';
export type LearningEvent = Readonly<{
  id: string; learnerId: string; type: EventType; lessonId: string;
  sessionId: string; occurredAt: string; idempotencyKey: string;
  evidence: Evidence; data: Readonly<{ fromStage?: string; toStage?: string; outcome?: 'correct' | 'partial' | 'incorrect' | 'ungraded' }>;
}>;
export function learnerEvents(events: readonly LearningEvent[], actor: string): LearningEvent[] {
  if (!actor) return [];
  const seen = new Set<string>();
  return events.filter(e => {
    if (e.learnerId !== actor || !e.id || !e.lessonId || !e.sessionId || !e.idempotencyKey || !Number.isFinite(Date.parse(e.occurredAt))) return false;
    const key = e.learnerId + ':' + e.idempotencyKey;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function projectArtifact(events: readonly LearningEvent[], actor: string) {
  const eligible = learnerEvents(events, actor).filter(e =>
    (e.type === 'session.progressed' && !!e.data.fromStage && !!e.data.toStage && e.data.fromStage !== e.data.toStage) ||
    e.type === 'question.asked' || e.type === 'concept.revisited'
  );
  const n = eligible.length;
  // Demonstration thresholds, not validated evidence of mastery.
  return { state: n >= 5 ? 'evolved' : n >= 2 ? 'developing' : 'seeded', activityCount: n, triggerIds: eligible.map(e => e.id) };
}
export type Relic = Readonly<{ id: string; learnerId: string; title: string; evidence: Evidence; triggerIds: readonly string[]; status: 'candidate' | 'reviewed' | 'preserved' | 'dismissed' }>;
export function preserveRelic(relic: Relic, actor: string, confirmed: boolean): Relic {
  if (!actor || relic.learnerId !== actor) throw new Error('Forbidden');
  if (!confirmed || relic.status !== 'reviewed') throw new Error('Review and confirmation required');
  return { ...relic, status: 'preserved' };
}
