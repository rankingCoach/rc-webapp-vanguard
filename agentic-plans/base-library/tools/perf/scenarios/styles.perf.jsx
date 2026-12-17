// Style cost of a page of 2,000 Vanguard nodes (plan 02 §5): 250 rows of eight components.
//
// stylesheet-2000: the page stays mounted; each run disables the package stylesheet, lets a frame pass, then
//   enables it and forces style and layout, 16 times, and reports the mean of one enable step. RecalcStyleDuration and
//   LayoutDuration are the CDP Performance.getMetrics deltas over that step (thread time). parseMs is `new CSSStyleSheet().replaceSync(<the stylesheet text>)` (Blink parses
//   declaration blocks lazily, so this is tokenising and selector parsing, not every declaration).
// look-switch-2000: the same page with the stylesheet on; each run sets body[data-design-language="default"] and then
//   removes it again (classic), each followed by a forced style and layout, CDP deltas per direction.
import { Button } from '@rankingcoach/vanguard/Button';
import { CheckBox } from '@rankingcoach/vanguard/CheckBox';
import { Icon, IconNames } from '@rankingcoach/vanguard/Icon';
import { Input } from '@rankingcoach/vanguard/Input';
import { Select } from '@rankingcoach/vanguard/Select';
import { Switch } from '@rankingcoach/vanguard/Switch';
import { Text } from '@rankingcoach/vanguard/Text';
import { cdpMetrics, expectCount, expectThat, forceLayout, frames, label, ProfiledRoot, scenario, until } from './harness';
import { ICON_NAMES, iconNameChecks, must, styleChangedChecks, styleSameChecks, styleSnapshot } from './checks.mjs';
const ROWS = 250;
const TOGGLES = 16;
const ICONS = ICON_NAMES;
const OPTIONS = Array.from({ length: 5 }, (_, i) => ({ key: i, value: `v${i}`, title: label(i) }));
const Page = () => (<div>
    {Array.from({ length: ROWS }, (_, i) => (<div key={i}>
        <Text>{`Row ${i} ${label(i)}`}</Text>
        <Text>{`Row <b>${i}</b> with <i>markup</i>`}</Text>
        <Button>{label(i)}</Button>
        <CheckBox label={label(i)} defaultChecked={i % 2 === 0}/>
        <Switch defaultChecked={i % 3 === 0}/>
        <Icon testId={'perf-icon'}>{ICONS[i % ICONS.length]}</Icon>
        <Input label={label(i)} defaultValue={`value ${i}`}/>
        <Select label={label(i)} options={OPTIONS} value={`v${i % 5}`}/>
      </div>))}
  </div>);
/** The package stylesheet as the dev server injected it (`import '@rankingcoach/vanguard/style.css'` in setup.mjs). */
const packageSheet = () => {
    const owners = [...document.querySelectorAll('style[data-vite-dev-id]')].filter((s) => /@rankingcoach\/vanguard\/dist\/[^/]*\.css$/.test(s.getAttribute('data-vite-dev-id') ?? ''));
    if (owners.length !== 1 || !owners[0].sheet)
        throw new Error(`perf: expected one package stylesheet, found ${owners.length}`);
    return owners[0];
};
const mountPage = async () => {
    const r = new ProfiledRoot();
    r.renderSync(<Page />);
    await until(() => r.host.querySelectorAll('[data-testid="perf-icon"] svg').length === ROWS, `${ROWS} icon glyphs`);
    // The inputs and selects load glyphs of their own: wait until the page stops growing.
    let last = -1;
    let stable = 0;
    while (stable < 5) {
        await frames(1);
        const now = r.host.getElementsByTagName('*').length;
        stable = now === last ? stable + 1 : 0;
        last = now;
    }
    // The page really is 250 rows of eight components (less markup would make every style step cheaper).
    r.requireWork('the page mount');
    expectCount('rows', r.host.firstElementChild?.childElementCount ?? 0, ROWS);
    const short = [...r.host.firstElementChild.children].findIndex((row) => row.childElementCount !== 8);
    expectThat(`every row holds its eight component roots (row ${short} does not)`, short === -1);
    for (const slot of ['button', 'checkbox', 'switch', 'input', 'text']) {
        const n = r.host.querySelectorAll(`[data-slot="${slot}"]`).length;
        expectThat(`at least ${ROWS} [data-slot="${slot}"] (found ${n})`, n >= ROWS);
    }
    expectCount('comboboxes', r.host.querySelectorAll('[role="combobox"]').length, ROWS);
    expectCount('icon glyphs', r.host.querySelectorAll('[data-testid="perf-icon"] svg').length, ROWS);
    expectCount('parsed <b> elements', r.host.querySelectorAll('b').length, ROWS);
    must(iconNameChecks(IconNames), 'pinned icon names');
    probes = PROBE_SLOTS.map((slot) => r.host.querySelector(`[data-slot="${slot}"]`)).filter(Boolean);
    expectCount('style probe elements', probes.length, 5);
    return r;
};
/** Probe elements whose computed style a stylesheet or look step must change (review m0-part2c finding 12). */
const PROBE_SLOTS = ['button', 'input', 'checkbox', 'switch', 'text'];
let probes = [];
const measureStep = async (step, what) => {
    if (!probes.length)
        throw new Error('perf: no probe elements for the style check');
    const before = styleSnapshot(probes, window);
    const m0 = await cdpMetrics();
    const t0 = performance.now();
    step();
    forceLayout();
    const wallMs = performance.now() - t0;
    const m1 = await cdpMetrics();
    // A step with no style recalculation measured nothing (a missing sheet or look would read as free), and a
    // recalculation of something else does not count: the probes' computed style must have changed.
    expectThat(`a style recalculation in the step (RecalcStyleCount ${m0.recalcStyleCount} -> ${m1.recalcStyleCount})`, m1.recalcStyleCount > m0.recalcStyleCount);
    // Every one of the five probes must change (review m0-part2d-a finding 15), not one property anywhere.
    const after = styleSnapshot(probes, window);
    must(styleChangedChecks(before, after, what, PROBE_SLOTS));
    return {
        recalcStyleMs: m1.recalcStyleMs - m0.recalcStyleMs,
        layoutMs: m1.layoutMs - m0.layoutMs,
        wallMs,
        recalcs: m1.recalcStyleCount - m0.recalcStyleCount,
        before,
        after,
    };
};
scenario('stylesheet-2000', {
    setup: mountPage,
    run: async () => {
        const owner = packageSheet();
        const sheet = owner.sheet;
        // Measured on the control, one enable step per run was bimodal in blocks of 7-8 runs (about 67 ms, then about
        // 50 ms, repeating): Blink alternates between two states. A run therefore averages TOGGLES enable steps, which
        // spans both states.
        const on = { recalcStyleMs: 0, layoutMs: 0, wallMs: 0 };
        let enabledRef = null;
        for (let k = 0; k < TOGGLES; k++) {
            sheet.disabled = true;
            forceLayout();
            await frames(1);
            const step = await measureStep(() => {
                sheet.disabled = false;
            }, 'enabling the package stylesheet');
            // Every enable step reaches the same styled state (the expected transition, not any change).
            if (enabledRef === null)
                enabledRef = step.after;
            else
                must(styleSameChecks(enabledRef, step.after, `enable step ${k}`, PROBE_SLOTS));
            on.recalcStyleMs += step.recalcStyleMs / TOGGLES;
            on.layoutMs += step.layoutMs / TOGGLES;
            on.wallMs += step.wallMs / TOGGLES;
        }
        await frames(1);
        const text = owner.textContent ?? '';
        const parsed = new CSSStyleSheet();
        const t0 = performance.now();
        parsed.replaceSync(text);
        const parseMs = performance.now() - t0;
        if (parsed.cssRules.length < 1000)
            throw new Error('perf: the package stylesheet parsed into too few rules');
        return { recalcStyleMs: on.recalcStyleMs, layoutMs: on.layoutMs, wallMs: on.wallMs, parseMs };
    },
    teardown: async (r) => {
        packageSheet().sheet.disabled = false;
        r.dispose();
    },
});
scenario('look-switch-2000', {
    setup: mountPage,
    run: async () => {
        document.body.removeAttribute('data-design-language');
        forceLayout();
        await frames(2);
        const toDefault = await measureStep(() => document.body.setAttribute('data-design-language', 'default'), 'classic -> default look');
        await frames(2);
        const toClassic = await measureStep(() => document.body.removeAttribute('data-design-language'), 'default -> classic look');
        // Switching back restores the classic look on every probe (the expected transition, not any change).
        must(styleSameChecks(toDefault.before, toClassic.after, 'classic -> default -> classic', PROBE_SLOTS));
        return {
            toDefaultRecalcStyleMs: toDefault.recalcStyleMs,
            toDefaultLayoutMs: toDefault.layoutMs,
            toClassicRecalcStyleMs: toClassic.recalcStyleMs,
            toClassicLayoutMs: toClassic.layoutMs,
            wallMs: toDefault.wallMs + toClassic.wallMs,
        };
    },
    teardown: async (r) => {
        document.body.removeAttribute('data-design-language');
        r.dispose();
    },
});
