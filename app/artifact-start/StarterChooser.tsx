'use client';

import { useEffect, useState } from 'react';
import { ARTIFACT_SEEDS, type ArtifactSeedId } from '@/lib/identity/artifactCatalog';
import styles from './starter.module.css';

type Saved = { kind: ArtifactSeedId; selected_at?: string };
type Availability = 'loading' | 'ready' | 'signin' | 'unavailable' | 'error';

function validSelection(value: unknown): value is Saved {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.kind === 'string' && ARTIFACT_SEEDS.some(a => a.id === candidate.kind);
}

export default function StarterChooser() {
  const [selected, setSelected] = useState<ArtifactSeedId | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [availability, setAvailability] = useState<Availability>('loading');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch('/api/identity/starter', { cache: 'no-store', credentials: 'same-origin', signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) { setAvailability('signin'); return; }
        if (response.status === 503) { setAvailability('unavailable'); return; }
        if (!response.ok) throw new Error('Unable to load');
        const data: unknown = await response.json();
        if (!data || typeof data !== 'object' || (data as Record<string, unknown>).ok !== true) throw new Error('Invalid data');
        const selection = (data as Record<string, unknown>).selection;
        if (selection !== null && !validSelection(selection)) throw new Error('Invalid selection');
        if (!controller.signal.aborted) { setSaved(selection as Saved | null); setAvailability('ready'); }
      } catch { if (!controller.signal.aborted) setAvailability('error'); }
    })();
    return () => controller.abort();
  }, []);

  async function confirm() {
    if (!selected || saving || availability !== 'ready' || saved) return;
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/identity/starter', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: selected }),
      });
      if (response.status === 401) { setAvailability('signin'); return; }
      if (response.status === 503) { setAvailability('unavailable'); return; }
      if (!response.ok) throw new Error('Request failed');
      const data: unknown = await response.json();
      if (!data || typeof data !== 'object') throw new Error('Unexpected response');
      const selection = (data as Record<string, unknown>).selection;
      if (!validSelection(selection)) throw new Error('Unexpected selection');
      setSaved(selection);
      setMessage(selection.kind === selected ? 'Your starter choice is saved.' : 'An earlier starter was already saved to your account; your original choice remains unchanged.');
    } catch { setMessage('We could not save your choice. Please try again.'); }
    finally { setSaving(false); }
  }

  const choice = ARTIFACT_SEEDS.find(item => item.id === (saved?.kind ?? selected));
  return <main className={styles.shell}><div className={styles.content}>
    <nav className={styles.nav}><a href="/">PHYSI Learn</a><a href="/collection">My collection</a></nav>
    <header className={styles.intro}>
      <p className={styles.eyebrow}>YOUR STORY STARTS HERE</p>
      <h1>Choose your beginning.</h1>
      <p>An artifact is not a trophy. It begins as a symbol of the kind of learner you are curious to become. What happens next depends on your own journey.</p>
      <div className={styles.notice} role="status">
        {availability === 'loading' && 'Checking your private starter selection...'}
        {availability === 'signin' && <>Please <a href="/login">sign in</a> before choosing a starter. Nothing here is saved without your account.</>}
        {availability === 'unavailable' && 'Starter saving is not enabled yet. You can browse the concepts, but no choice will be saved.'}
        {availability === 'error' && 'Your selection could not be loaded. No changes have been made. Refresh to try again.'}
        {availability === 'ready' && (saved ? 'Your starter is saved to your personal account. Current starter selections are permanent until the change-choice rules are implemented.' : 'Select your starter and confirm to save it to your own account.')}
      </div>
    </header>
    <section aria-labelledby="starter-heading">
      <h2 id="starter-heading" className={styles.sectionTitle}>Four possible beginnings</h2>
      <div className={styles.grid} role="group" aria-label="Choose a starter artifact">
        {ARTIFACT_SEEDS.map(a => {
          const active = (saved?.kind ?? selected) === a.id;
          return <button type="button" key={a.id} aria-pressed={active} disabled={!!saved || availability === 'loading'} className={`${styles.card} ${active ? styles.active : ''}`} onClick={() => { setSelected(a.id); setMessage(''); }}>
            <span className={styles.symbol} aria-hidden="true">{a.symbol}</span>
            <span className={styles.association}>{a.association}</span>
            <span className={styles.name}>{a.name}</span>
            <span className={styles.description}>{a.description}</span>
            <span className={styles.selectLabel}>{saved?.kind === a.id ? 'Your saved beginning' : active ? 'Selected' : 'Explore this beginning'}</span>
          </button>;
        })}
      </div>
    </section>
    <section className={styles.summary} aria-live="polite" aria-atomic="true">
      <div><p className={styles.eyebrow}>YOUR STARTER</p><h2>{choice?.name ?? 'No artifact selected yet'}</h2>
        <p>{saved ? 'Your first choice has been recorded. This is a starting identity, not an academic achievement or evolved artifact.' : choice ? `A beginning shaped by ${choice.association.toLowerCase()}. It's still a seed, not an achievement.` : 'Browse the possibilities above, then select one that speaks to you.'}</p>
        {message && <p role="status">{message}</p>}
      </div>
      <div className={styles.controls}>
        <button type="button" onClick={() => void confirm()} disabled={!selected || !!saved || availability !== 'ready' || saving} className={styles.confirm}>{saving ? 'Saving...' : saved ? 'Starter saved' : 'Save my starter'}</button>
        {selected && !saved && <button type="button" onClick={() => { setSelected(null); setMessage(''); }} className={styles.clear}>Clear selection</button>}
      </div>
    </section>
    <footer className={styles.footer}>Every learner owns their own artifact and history. Shared course notes never transfer ownership. Starter saving is separate from artifact evolution.</footer>
  </div></main>;
}
