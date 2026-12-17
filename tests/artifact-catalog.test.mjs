import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const raw = readFileSync(new URL('../lib/identity/artifactCatalog.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(raw, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { ARTIFACT_SEEDS, artifactSeed, proposeStarterSelection } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

test('baseline catalog has four unique stable seeds', () => {
  assert.deepEqual(ARTIFACT_SEEDS.map(a => a.id), ['explorer_compass','circuit_lantern','archive_book','celestial_map']);
  assert.equal(new Set(ARTIFACT_SEEDS.map(a => a.id)).size, ARTIFACT_SEEDS.length);
  for (const seed of ARTIFACT_SEEDS) {
    assert.equal(seed.initialState, 'seeded');
    assert.equal(seed.defaultAccess, 'available_to_choose');
    assert.ok(seed.name && seed.description && seed.association);
  }
});

test('unknown starters are rejected and selection does not imply evolution', () => {
  assert.equal(proposeStarterSelection('invented'), null);
  assert.equal(artifactSeed('invented'), undefined);
  assert.deepEqual(proposeStarterSelection('explorer_compass'), { kind: 'explorer_compass', state: 'seeded' });
});
