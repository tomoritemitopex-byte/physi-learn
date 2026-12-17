'use client';

import { useCallback, useEffect, useState } from 'react';
import styles from './collection.module.css';

type Artifact = { id: string; kind: string; state: string; rule_version: number };
type Relic = { id: string; title: string; evidence_level: string; preserved_at: string | null };
type CollectionData = { artifacts: Artifact[]; relics: Relic[] };
type ViewState = { kind: 'loading' } | { kind: 'signed-out' | 'unavailable' | 'error'; message: string } | { kind: 'ready'; data: CollectionData };

const safeText = (v: string) => v.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());

export default function Collection() {
  const [state, setState] = useState<ViewState>({ kind: 'loading' });
  const [retry, setRetry] = useState(0);
  const refresh = useCallback(() => setRetry(n => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: 'loading' });
    void (async () => {
      try {
        const response = await fetch('/api/identity', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal });
        const json: unknown = await response.json();
        if (controller.signal.aborted) return;
        if (response.status === 401) { setState({ kind: 'signed-out', message: 'Sign in to see your own learning collection.' }); return; }
        if (response.status === 503) { setState({ kind: 'unavailable', message: 'Your private collection is not available yet. Nothing has been lost.' }); return; }
        if (!response.ok || !json || typeof json !== 'object') throw new Error('Unexpected response');
        const record = json as Record<string, unknown>;
        if (record.ok !== true || !Array.isArray(record.artifacts) || !Array.isArray(record.relics)) throw new Error('Unexpected collection');
        const artifacts: Artifact[] = record.artifacts.filter((v): v is Artifact => !!v && typeof v === 'object' && typeof v.id === 'string' && typeof v.kind === 'string' && typeof v.state === 'string' && typeof v.rule_version === 'number');
        const relics: Relic[] = record.relics.filter((v): v is Relic => !!v && typeof v === 'object' && typeof v.id === 'string' && typeof v.title === 'string' && typeof v.evidence_level === 'string' && (typeof v.preserved_at === 'string' || v.preserved_at === null));
        setState({ kind: 'ready', data: { artifacts, relics } });
      } catch {
        if (!controller.signal.aborted) setState({ kind: 'error', message: 'We could not load your collection. Please try again.' });
      }
    })();
    return () => controller.abort();
  }, [retry]);

  return <main className={styles.shell}>
    <div className={styles.wrap}>
      <nav className={styles.nav}><a href="/">PHYSI Learn</a><span>Private learning space</span></nav>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>YOUR LEARNING UNIVERSE</p>
        <h1>My collection</h1>
        <p>Artifacts evolve with your learning. Relics preserve the moments you choose to remember.</p>
        <span className={styles.privateLabel}>Only your authenticated account can request these records.</span>
      </header>
      {state.kind === 'loading' ? <section className={styles.panel} role="status">Loading your private collection...</section> :
       state.kind !== 'ready' ? <section className={styles.panel} role="status"><h2>{state.kind === 'signed-out' ? 'Your collection is private' : 'Not available yet'}</h2><p>{state.message}</p><div className={styles.actions}>{state.kind === 'signed-out' ? <a className={styles.button} href="/login">Sign in</a> : <button type="button" className={styles.button} onClick={refresh}>Try again</button>}</div></section> :
       <div aria-live="polite" className={styles.grid}>
         <section className={styles.panel}><p className={styles.eyebrow}>THE BECOMING</p><h2>Artifacts</h2><p>Objects that develop as your learning journey grows.</p>
           {state.data.artifacts.length === 0 ? <div className={styles.empty}><span aria-hidden="true">✧</span><h3>Your journey begins here</h3><p>No artifacts have been recorded yet. You do not need to earn one just by opening this page.</p></div>
           : <ul className={styles.list}>{state.data.artifacts.map(a => <li key={a.id}><div className={styles.artMark} aria-hidden="true">✧</div><div><h3>{safeText(a.kind)}</h3><p>Stage: {safeText(a.state)}</p><small>Evolution rule v{a.rule_version}</small></div></li>)}</ul>}
         </section>
         <section className={styles.panel}><p className={styles.eyebrow}>THE REMEMBERING</p><h2>Relics</h2><p>Meaningful moments preserved by you, not automatic badges.</p>
           {state.data.relics.length === 0 ? <div className={styles.empty}><span aria-hidden="true">◇</span><h3>Stories are still being written</h3><p>You have no preserved relics yet. A learning moment should be reviewed before it enters this collection.</p></div>
           : <ul className={styles.list}>{state.data.relics.map(r => <li key={r.id}><div className={styles.artMark} aria-hidden="true">◇</div><div><h3>{r.title}</h3><p>Evidence: {safeText(r.evidence_level)}</p><small>{r.preserved_at ? `Preserved ${new Date(r.preserved_at).toLocaleDateString()}` : 'Preservation date unavailable'}</small></div></li>)}</ul>}
         </section>
       </div>}
      <footer className={styles.foot}><p>Preview feature. No purchases, blockchain actions or public sharing.</p><a href="/identity-preview">Explore the fictional design demo</a></footer>
    </div>
  </main>;
}
