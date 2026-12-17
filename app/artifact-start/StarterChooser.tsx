'use client';

import { useState } from 'react';
import { ARTIFACT_SEEDS, proposeStarterSelection, type ArtifactSeedId } from '@/lib/identity/artifactCatalog';
import styles from './starter.module.css';

export default function StarterChooser() {
  const [selected, setSelected] = useState<ArtifactSeedId | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const choice = selected ? ARTIFACT_SEEDS.find(item => item.id === selected) : undefined;
  function select(id: ArtifactSeedId) { setSelected(id); setConfirmed(false); }
  function confirm() {
    if (selected && proposeStarterSelection(selected)) setConfirmed(true);
  }
  return <main className={styles.shell}>
    <div className={styles.content}>
      <nav className={styles.nav}><a href="/">PHYSI Learn</a><a href="/collection">My collection</a></nav>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>YOUR STORY STARTS HERE</p>
        <h1>Choose your beginning.</h1>
        <p>An artifact is not a trophy. It begins as a symbol of the kind of learner you are curious to become. What happens next depends on your own journey.</p>
        <div className={styles.notice} role="note"><strong>Design preview only:</strong> this choice stays on this page. It is not saved to your account, doesn't unlock anything and is not evidence of mastery.</div>
      </header>
      <section aria-labelledby="starter-heading">
        <h2 id="starter-heading" className={styles.sectionTitle}>Four possible beginnings</h2>
        <div className={styles.grid} role="group" aria-label="Choose a starter artifact">
          {ARTIFACT_SEEDS.map(a => {
            const active = selected === a.id;
            return <button type="button" key={a.id} aria-pressed={active} className={`${styles.card} ${active ? styles.active : ''}`} onClick={() => select(a.id)}>
              <span className={styles.symbol} aria-hidden="true">{a.symbol}</span>
              <span className={styles.association}>{a.association}</span>
              <span className={styles.name}>{a.name}</span>
              <span className={styles.description}>{a.description}</span>
              <span className={styles.selectLabel}>{active ? 'Selected for preview' : 'Explore this beginning'}</span>
            </button>;
          })}
        </div>
      </section>
      <section className={styles.summary} aria-live="polite" aria-atomic="true">
        <div>
          <p className={styles.eyebrow}>YOUR STARTER</p>
          <h2>{choice ? choice.name : 'No artifact selected yet'}</h2>
          <p>{confirmed && choice ? `You chose ${choice.name} for this preview. Your real starter will be seeded only after authenticated, persistent selection is implemented.` : choice ? `A beginning shaped by ${choice.association.toLowerCase()}. It's still a seed, not an achievement.` : 'Browse the possibilities above, then select one that speaks to you.'}</p>
        </div>
        <div className={styles.controls}>
          <button type="button" onClick={confirm} disabled={!selected || confirmed} className={styles.confirm}>{confirmed ? 'Preview confirmed' : 'Confirm preview choice'}</button>
          {selected && <button type="button" onClick={() => { setSelected(null); setConfirmed(false); }} className={styles.clear}>Start over</button>}
        </div>
      </section>
      <footer className={styles.footer}>Every learner will own their own artifact and history. Shared course notes do not transfer ownership.</footer>
    </div>
  </main>;
}
