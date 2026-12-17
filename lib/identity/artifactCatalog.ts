// The baseline artifact catalog describes possible beginnings, not earned rewards.
// Selecting/owning an artifact is separate from learning evidence and evolution.
export type ArtifactSeedId = 'explorer_compass' | 'circuit_lantern' | 'archive_book' | 'celestial_map';
export type ArtifactSeed = Readonly<{
  id: ArtifactSeedId;
  name: string;
  symbol: string;
  association: string;
  description: string;
  initialState: 'seeded';
  defaultAccess: 'available_to_choose';
}>;

export const ARTIFACT_SEEDS: readonly ArtifactSeed[] = Object.freeze([
  { id: 'explorer_compass', name: "Explorer's Compass", symbol: '✧', association: 'Curiosity', description: 'For questions that take you somewhere new.', initialState: 'seeded', defaultAccess: 'available_to_choose' },
  { id: 'circuit_lantern', name: 'Circuit Lantern', symbol: '✦', association: 'Understanding', description: 'For ideas that slowly become clear.', initialState: 'seeded', defaultAccess: 'available_to_choose' },
  { id: 'archive_book', name: 'Archive Book', symbol: '◇', association: 'Reflection', description: 'For connections between what you know and what you revisit.', initialState: 'seeded', defaultAccess: 'available_to_choose' },
  { id: 'celestial_map', name: 'Celestial Map', symbol: '❋', association: 'Discovery', description: 'For seeing how different subjects connect.', initialState: 'seeded', defaultAccess: 'available_to_choose' },
]);

export function artifactSeed(id: string): ArtifactSeed | undefined {
  return ARTIFACT_SEEDS.find(item => item.id === id);
}

// Pure proposal only: the server must own assignment and confirm authenticated intent.
export function proposeStarterSelection(id: string): { kind: ArtifactSeedId; state: 'seeded' } | null {
  const seed = artifactSeed(id);
  return seed ? { kind: seed.id, state: 'seeded' } : null;
}
