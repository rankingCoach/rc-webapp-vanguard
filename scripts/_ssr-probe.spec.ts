import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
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
  'BenchmarkGauge#BenchmarkGauge': "TypeError: Cannot read properties of undefined (reading 'length')",
  'Charts#BigLegend': "TypeError: Cannot read properties of undefined (reading 'map')",
  'Charts#DonutChartDirectories': "TypeError: Cannot read properties of undefined (reading 'reduce')",
  'Notification#NotificationReview': 'Error: Invalid tag: ',
  'common/AdPreview#AdPreview': "TypeError: Cannot destructure property 'headline1' of 'g' as it is undefined.",
  'common/AiVisibilityPending#AiVisibilityPending': "TypeError: Cannot read properties of undefined (reading 'map')",
  'common/BusinessDirectoriesCard#BusinessDirectoriesCard': "TypeError: Cannot read properties of undefined (reading 'statusBadgeStatus')",
  'common/EntityListPage#EntityListPage': "TypeError: Cannot read properties of undefined (reading 'data')",
  'common/LandingPage#LandingPage': "TypeError: Cannot read properties of undefined (reading 'type')",
  'common/OpeningTimes#OpeningTimes': "TypeError: Cannot read properties of undefined (reading 'map')",
  'common/PaymentMethod#SepaComponent': "TypeError: Cannot read properties of undefined (reading 'slice')",
  'common/PhoneNumbers#PhoneNumbers': "TypeError: Cannot read properties of undefined (reading 'replace')",
  'common/ReputationYouVsCompetitors#ReputationYouVsCompetitors': "TypeError: Cannot read properties of undefined (reading 'unranked')",
};

const root = path.resolve(__dirname, '..');
const built = fs.existsSync(path.join(root, 'dist/subpaths/Button.js'));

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
  });
});
