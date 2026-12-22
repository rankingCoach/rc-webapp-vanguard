import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { summariseServerRender } from './agent-host-facts.mjs';
import { ssrFailures } from './ssr-probe.mjs';

/**
 * What renders on a server (review R-F1 finding 4). `scripts/ssr-probe.mjs` imports every `dist/subpaths` forwarder
 * without a DOM and renders every component export with `renderToString`, alone, with the least props its `.d.ts`
 * requires, inside `VanguardThemeProvider`. The entries below fail today; each carries its error (first line).
 *
 * - A failure not in the list fails the test: a component that rendered on a server stopped doing so.
 * - An entry in the list that renders now fails the test too: remove it, so the list only shrinks.
 *
 * Cause and repair per entry (repairs go to src/, not here). `dom` is the probe's control: the same element rendered
 * in jsdom; "yes" means only the server fails.
 */
const KNOWN_FAILURES: Record<string, string> = {
  // --- Server only (dom: yes or a jsdom gap). No forwarder fails at module scope: all 338 import without a DOM. ---
  // state initializer: useState(() => document.getElementById(targetId)). Repair: start from null, look up in useEffect.
  'common/Portal#default': 'ReferenceError: document is not defined',
  // render: createPortal(…, document.body). Repair: portal only after mount (a mounted flag set in useEffect).
  'common/FileDrop#FileDropOverlay': 'ReferenceError: document is not defined',
  // render: anchorElem={document.getElementById(ID)?.parentNode} (ReplyCommentItemForm.tsx:138). Repair: read it in an effect or a ref callback.
  'common/CommentItem#CommentItem': 'ReferenceError: document is not defined',

  // --- Fails in a DOM too, not a server matter ---
  // render: require(`${path}`) in an ES module (SvgImage.tsx:9). Repair: take the URL as a prop (or import it).
  'SvgImage#SvgImage': 'ReferenceError: require is not defined',
  // render: reads the Google Maps global the host loads. Repair: guard `typeof google` until the Maps script is there.
  'GoogleMaps#GoogleMapsMarker': 'ReferenceError: google is not defined',

  // --- A part that needs its parent (the contract; rendered alone by the probe) ---
  'GoogleMaps#GoogleMapsAdvancedMarker': 'Error: Invariant failed: useGoogleMap needs a GoogleMap available up in the tree',
  'Modal#ModalRoot': 'Error: useModalContext must be used within a ModalProvider',
  'Tooltip#Tooltip': 'Error: Vanguard: <Tooltip.Root> needs one <Tooltip.Trigger> and one <Tooltip.Popup>.',
  'TreeView#TreeItem': 'Error: TreeItem must be rendered inside a TreeView',

  // --- Needs real data: the least required props are not enough (fails the same in a DOM) ---
  // The probe reads the required props of an intersection type (`A & B`) since the review of PR 78: seven entries
  // that failed only because it passed no props render now and left this list (BenchmarkGauge, BigLegend, AdPreview,
  // AiVisibilityPending, BusinessDirectoriesCard, OpeningTimes, ReputationYouVsCompetitors).
  // an empty `data` array: `[].reduce(fn)` without an initial value (the least array the type allows)
  'Charts#DonutChartDirectories': 'TypeError: Reduce of empty array with no initial value',
  'Notification#NotificationReview': 'Error: Invalid tag: ',
  'common/EntityListPage#EntityListPage': "TypeError: Cannot read properties of undefined (reading 'data')",
  'common/LandingPage#LandingPage': "TypeError: Cannot read properties of undefined (reading 'type')",
  'common/PaymentMethod#SepaComponent': "TypeError: Cannot read properties of undefined (reading 'slice')",
  'common/PhoneNumbers#PhoneNumbers': "TypeError: Cannot read properties of undefined (reading 'replace')",
};

const root = path.resolve(__dirname, '..');
// A build is there when its entry is: without the forwarders the probe has nothing to read and the counts below fail,
// instead of the suite being skipped because the very files it checks are missing.
const built = fs.existsSync(path.join(root, 'dist/index.js'));

type Facts = { format: number; forwarders: Record<string, { import: string; exports: Record<string, { kind: string; render?: string }> }> };

describe.skipIf(!built)('ssr-probe over dist/subpaths', () => {
  test('every forwarder imports without a DOM and only the listed components fail to render on a server', () => {
    const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vg-ssr-probe-')), 'facts.json');
    execFileSync(process.execPath, [path.join(root, 'scripts/ssr-probe.mjs'), '--json', out], { cwd: root, stdio: 'pipe' });
    const facts: Facts = JSON.parse(fs.readFileSync(out, 'utf8'));
    fs.rmSync(path.dirname(out), { recursive: true, force: true });

    expect(facts.format).toBe(1);
    const components = Object.values(facts.forwarders).flatMap((f) => Object.values(f.exports)).filter((x) => x.kind === 'component');
    expect(Object.keys(facts.forwarders).length).toBeGreaterThan(300);
    expect(components.length).toBeGreaterThan(400);
    expect(JSON.stringify(facts)).not.toContain(root);

    const failures: Record<string, string> = ssrFailures(facts);
    const added = Object.keys(failures).filter((k) => !(k in KNOWN_FAILURES)).map((k) => `${k}: ${failures[k]}`);
    expect(added, 'new failures on a server (repair them; do not add them to KNOWN_FAILURES without a reason)').toEqual([]);
    const repaired = Object.keys(KNOWN_FAILURES).filter((k) => !(k in failures));
    expect(repaired, 'these render on a server now: remove them from KNOWN_FAILURES').toEqual([]);
    expect(failures).toEqual(KNOWN_FAILURES);
    // every failed render has its DOM control (jsdom is a dev dependency): the generator reads "server only" from it
    const uncontrolled = Object.entries(facts.forwarders).flatMap(([name, f]) =>
      Object.entries(f.exports).filter(([, x]) => x.render && x.render !== 'yes' && (x as { dom?: string }).dom === undefined).map(([exportName]) => `${name}#${exportName}`),
    );
    expect(uncontrolled).toEqual([]);
  });

  test('printed to a pipe, the facts arrive whole', () => {
    // more than one pipe buffer: the process must not end before the text is handed over
    const printed = execFileSync(process.execPath, [path.join(root, 'scripts/ssr-probe.mjs')], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }).toString();
    expect(printed.length).toBeGreaterThan(65_536);
    expect((JSON.parse(printed) as Facts).format).toBe(1);
  });
});

describe('summariseServerRender', () => {
  const probe = (dom?: string) => ({
    forwarders: {
      Button: { import: 'yes', exports: { Button: { kind: 'component', render: 'yes' }, useButton: { kind: 'hook' } } },
      'common/Portal': { import: 'yes', exports: { default: { kind: 'component', render: 'ReferenceError: document is not defined', ...(dom === undefined ? {} : { dom }) } } },
    },
  });

  test('names the components that fail on a server and render in a DOM', () => {
    expect(summariseServerRender(probe('yes'))).toEqual({
      forwarders: 2,
      importFailures: 0,
      components: 2,
      failures: 1,
      serverOnly: [{ forwarder: 'common/Portal', export: 'default', name: 'Portal', error: 'ReferenceError: document is not defined' }],
    });
    expect(summariseServerRender(probe('TypeError: also here')).serverOnly).toEqual([]);
  });

  test('refuses a failed render without its DOM control: no "server only" list is read from a control that did not run', () => {
    expect(() => summariseServerRender(probe())).toThrow(/common\/Portal#default fails on the server and has no DOM control/);
  });
});
