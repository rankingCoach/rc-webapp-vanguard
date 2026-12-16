// One Select with 1,000 options (plan 02 §5): open it, then type three characters into the open list (typeahead).
//   openToOptionsMs   mousedown → first option inserted in the DOM (MutationObserver stamp, not frame-bound; inserted,
//                     not necessarily visible yet);
//   openFirstOptionMs mousedown → the first painted frame in which the first option is visible (box, not hidden, no
//                     ancestor at opacity 0, text colour not transparent; moves in 16.7 ms frame steps);
//   openActualMs      Profiler actualDuration of the open;
//   type3SyncMs       the three key events plus a forced style and layout; type3ActualMs their Profiler time;
//   type3WallMs       first key → the next painted frame (frame-bound).
import { Select } from '@rankingcoach/vanguard/Select';
import { afterPaint, expectCount, forceLayout, frames, label, ProfiledRoot, scenario, stampWhen, until } from './harness';
import { must, visibleChecks, visibleTextChecks } from './checks.mjs';
const OPTIONS = Array.from({ length: 1000 }, (_, i) => ({ key: i, value: `v${i}`, title: label(i) }));
// Typeahead target: the option titles start with the 26 phonetic words; "yan" walks to the first "yankee" option.
const TYPED = ['y', 'a', 'n'];
const options = () => document.querySelectorAll('[role="option"]');
const listbox = () => document.querySelector('[role="listbox"]');
scenario('select-1000', {
    run: async () => {
        const r = new ProfiledRoot();
        r.renderSync(<Select label={'Perf select'} options={OPTIONS} value={'v0'}/>);
        await frames(2);
        const combo = r.host.querySelector('[role="combobox"]');
        if (!combo)
            throw new Error('perf: no combobox');
        // Open: mousedown on the trigger (how the select opens for a pointer), until the first option is painted.
        r.reset();
        const inserted = stampWhen(() => options().length > 0, 'first option');
        const t0 = performance.now();
        combo.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, view: window }));
        const openToOptionsMs = (await inserted) - t0;
        // openFirstOptionMs is stamped at the first painted frame in which the first option is visible (review
        // m0-part2c finding 12: an option that is inserted but transparent or hidden is not "painted"). On control
        // 2b683654 the list is inserted inside an element at opacity 0 (it fades in), so visibility cannot be required
        // at the insertion stamp; openToOptionsMs stays the DOM insertion time and says so. Each frame is checked after
        // it was painted (afterPaint), with the style the frame was painted from; at most 120 frames (about 2 s).
        let visibleAt = null;
        let lastProblems = [];
        for (let f = 0; f < 120 && visibleAt === null; f++) {
            await afterPaint();
            // Visible AND showing its text (review m0-part2d-a finding 15: an empty visible box does not count).
            lastProblems = visibleTextChecks(options()[0], label(0), window);
            if (!lastProblems.length)
                visibleAt = performance.now();
        }
        must(visibleAt === null ? lastProblems : [], 'the first option never became visible within 120 frames');
        const openFirstOptionMs = visibleAt - t0;
        await until(() => options().length === 1000, '1000 options');
        await frames(2);
        r.requireWork('the open');
        expectCount('options in the open list', options().length, 1000);
        const all = options();
        for (const i of [0, 1, 500, 999])
            must([...visibleChecks(all[i], window), ...((all[i].textContent ?? '').includes(label(i)) ? [] : [`option ${i} shows "${all[i].textContent}", expected "${label(i)}"`])], `option ${i}`);
        const openActualMs = r.actual;
        const focused = document.activeElement;
        if (!listbox()?.contains(focused) && focused !== listbox())
            throw new Error('perf: focus is not in the open list');
        // Type three characters on the focused list, then wait for the frame after the last one.
        // type3SyncMs: the three key events (their handlers run synchronously) plus a forced style and layout.
        r.reset();
        const t1 = performance.now();
        for (const key of TYPED) {
            const target = document.activeElement ?? focused;
            target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
            target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
        }
        forceLayout();
        const type3SyncMs = performance.now() - t1;
        await afterPaint();
        const type3WallMs = performance.now() - t1;
        await frames(1);
        const type3ActualMs = r.actual;
        const active = (document.activeElement?.textContent ?? '').trim();
        if (!active.startsWith('yankee'))
            throw new Error(`perf: typeahead did not reach "yankee" (active: "${active}")`);
        r.dispose();
        await frames(2);
        // A popup that outlives its root would grow the page run after run.
        if (listbox())
            throw new Error('perf: the list stayed in the DOM after unmount');
        return { openToOptionsMs, openFirstOptionMs, openActualMs, type3SyncMs, type3ActualMs, type3WallMs };
    },
});
