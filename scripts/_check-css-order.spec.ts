import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, expect, it } from 'vitest';

const key = (name: string) => ` > .${name} #1`;
const selectors = ['one', 'two', 'three'];
const crossed = ['a', 'b', 'c', 'd', 'old'];
const baseline = ['start', ...crossed, ...selectors, 'four', 'tail', 'end'];
const candidate = ['start', ...selectors, ...crossed, 'four', 'tail', 'end'];
const record = {
  allowMoved: { dist: [], 'dist-wordpress': [] },
  expectedMoves: {
    dist: selectors.map((name) => ({
      key: key(name),
      crossedCount: 5,
      crossedSha256: createHash('sha256')
        .update(JSON.stringify(['a', 'b', 'c', 'd', 'old'].map((rule) => [key(rule), 'after'])))
        .digest('hex'),
      reason: 'Reviewed fixture move',
      review: 'review 68b',
    })),
    'dist-wordpress': [],
  },
  renamedCrossings: {
    dist: [{ oldKey: key('old'), newKey: key('scoped-old'), commit: '22945287' }],
    'dist-wordpress': [],
  },
};

let scratch: string | undefined;
afterEach(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
});

const run = (head: string[], settings = record) => {
  const root = mkdtempSync(join(tmpdir(), 'vg-css-order-'));
  scratch = root;
  const write = (file: string, value: string) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, value);
  };
  const config = join(root, 'agentic-plans/mui-upgrade-gates/baseline');
  const script = join(root, 'scripts/check-css-order.mjs');
  const base = join(root, 'vanguard-prop-type-baseline/fixture/package');
  const target = join(root, 'candidate');
  write(join(config, 'exported-prop-types.json'), JSON.stringify({ baseline: { sha256: 'fixture' } }));
  write(join(config, 'css-order-allow.json'), JSON.stringify(settings));
  mkdirSync(dirname(script));
  copyFileSync(new URL('./check-css-order.mjs', import.meta.url), script);
  const css = (order: string[]) => order.map((name) => `.${name}{color:red}`).join('');
  write(join(base, 'dist/vanguard.css'), css(baseline));
  write(join(target, 'dist/vanguard.css'), css(head));
  write(join(base, 'dist-wordpress/vanguard.css'), css(['wp']));
  write(join(target, 'dist-wordpress/vanguard.css'), css(['wp']));
  const result = spawnSync(process.execPath, [script, target], {
    encoding: 'utf8',
    env: { ...process.env, TMPDIR: root, TMP: root, TEMP: root },
  });
  return { status: result.status, output: result.stdout + result.stderr };
};

it.each([candidate, candidate.map((name) => (name === 'old' ? 'scoped-old' : name))])(
  'accepts the exact reviewed moves with either spelling of the crossed rule',
  (...head) => expect(run(head).status).toBe(0),
);

it('rejects an altered moved key in the record', () => {
  const settings = structuredClone(record);
  settings.expectedMoves.dist[0].key = key('zero');
  const result = run(candidate, settings);
  expect(result.status).toBe(1);
  expect(result.output).toContain(`moved: ${key('one')}`);
  expect(result.output).toContain(`missing expected move: ${key('zero')}`);
});

it('rejects a one-character typo in the renamed crossing', () => {
  const settings = structuredClone(record);
  settings.renamedCrossings.dist[0].newKey = key('scoped-olx');
  const result = run(candidate.map((name) => (name === 'old' ? 'scoped-old' : name)), settings);
  expect(result.status).toBe(1);
  expect(result.output).toContain(`changed crossed range: ${key('one')}`);
});

it('rejects a pack that contains both spellings of a renamed crossing', () => {
  const result = run([...candidate, 'scoped-old']);
  expect(result.status).toBe(1);
  expect(result.output).toContain(`duplicate crossing identity: ${key('old')}`);
});

it('rejects a fourth move', () => {
  const result = run(['start', ...selectors, 'four', ...crossed, 'tail', 'end']);
  expect(result.status).toBe(1);
  expect(result.output).toContain(`moved: ${key('four')}`);
});

it('rejects an extra move from the end of the baseline', () => {
  const result = run(['start', ...selectors, ...crossed, 'end', 'four', 'tail']);
  expect(result.status).toBe(1);
  expect(result.output).toContain(`moved: ${key('end')}`);
});

it('rejects a missing expected move', () => {
  const result = run(['start', 'one', 'two', ...crossed, 'three', 'four', 'tail', 'end']);
  expect(result.status).toBe(1);
  expect(result.output).toContain(`missing expected move: ${key('three')}`);
});

it('rejects a range with one crossed key removed', () => {
  const result = run(candidate.filter((name) => name !== 'b'));
  expect(result.status).toBe(1);
  expect(result.output).toContain(`changed crossed range: ${key('one')}`);
});
