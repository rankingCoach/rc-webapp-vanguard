// Mount scenarios of plan 02 §5: many instances of one component, measured with <Profiler> actualDuration.
// Every mount asserts what it rendered (review m0-part2a finding 17): the number of component roots, the elements a
// consumer sees (buttons, inputs, checkboxes, comboboxes, glyphs, parsed markup) and one representative text or value.
import { Button } from '@rankingcoach/vanguard/Button';
import { CheckBox } from '@rankingcoach/vanguard/CheckBox';
import { Icon, IconNames } from '@rankingcoach/vanguard/Icon';
import { Input } from '@rankingcoach/vanguard/Input';
import { Select } from '@rankingcoach/vanguard/Select';
import { Text } from '@rankingcoach/vanguard/Text';
import { expectCount, expectThat, label, mountOnce, scenario, stampWhen } from './harness';
import { glyphChecks, glyphsDrawn, ICON_NAMES, iconNameChecks, must } from './checks.mjs';
const range = (n) => Array.from({ length: n }, (_, i) => i);
const SELECT_OPTIONS = range(8).map((i) => ({ key: i, value: `v${i}`, title: label(i) }));
/** The wrapper <div> every scenario renders into the host: its children are the component roots. */
const roots = (host, n, what) => {
    const wrapper = host.firstElementChild;
    expectThat(`${what}: a wrapper element`, !!wrapper);
    expectCount(`${what} roots`, wrapper.childElementCount, n);
    return wrapper;
};
const count = (host, selector) => host.querySelectorAll(selector).length;
scenario('mount-button-500', {
    run: () => mountOnce(<div>{range(500).map((i) => <Button key={i}>{label(i)}</Button>)}</div>, undefined, (host) => {
        roots(host, 500, 'Button');
        expectCount('<button> elements', count(host, 'button'), 500);
        expectThat(`the first button shows "${label(0)}"`, (host.querySelector('button')?.textContent ?? '').includes(label(0)));
        expectThat(`the last button shows "${label(499)}"`, ([...host.querySelectorAll('button')].at(-1)?.textContent ?? '').includes(label(499)));
    }),
});
scenario('mount-input-200', {
    run: () => mountOnce(<div>{range(200).map((i) => <Input key={i} label={label(i)} defaultValue={`value ${i}`}/>)}</div>, undefined, (host) => {
        roots(host, 200, 'Input');
        const inputs = host.querySelectorAll('input');
        expectCount('<input> elements', inputs.length, 200);
        expectThat('the last input holds "value 199"', inputs[199]?.value === 'value 199');
        expectThat(`the first label shows "${label(0)}"`, (host.textContent ?? '').includes(label(0)));
    }),
});
scenario('mount-checkbox-200', {
    run: () => mountOnce(<div>{range(200).map((i) => <CheckBox key={i} label={label(i)} defaultChecked={i % 2 === 0}/>)}</div>, undefined, (host) => {
        roots(host, 200, 'CheckBox');
        expectCount('checkbox inputs', count(host, 'input[type="checkbox"]'), 200);
        expectCount('checked checkboxes', count(host, 'input[type="checkbox"]:checked'), 100);
        expectThat(`the last label shows "${label(199)}"`, (host.textContent ?? '').includes(label(199)));
    }),
});
scenario('mount-select-closed-100', {
    run: () => mountOnce(<div>{range(100).map((i) => <Select key={i} label={label(i)} options={SELECT_OPTIONS} value={`v${i % 8}`}/>)}</div>, undefined, (host) => {
        roots(host, 100, 'Select');
        expectCount('comboboxes', count(host, '[role="combobox"]'), 100);
        expectCount('open options (closed selects)', document.querySelectorAll('[role="option"]').length, 0);
        expectThat(`the selected value of the second select shows "${label(1)}"`, (host.querySelectorAll('[role="combobox"]')[1]?.textContent ?? '').includes(label(1)));
    }),
});
// 300 icons of 30 names: time from the render call until every glyph is in the DOM (the glyphs load through import();
// MutationObserver stamp, not frame-bound).
// The first warm-up run is the cold load (chunks fetched); it is kept as `first` in the result, not in the median.
// The 30 names are pinned in checks.mjs (review m0-part2c finding 12: an enumeration change must not swap the icons
// measured); each must exist in the archive's IconNames.
scenario('icon-300x30', {
    run: async () => {
        must(iconNameChecks(IconNames), 'pinned icon names');
        // The timer stops when all 300 glyphs DRAW something (review m0-part2d-a finding 15), not when 300 SVG shells
        // exist: a glyph whose paths arrive later, or a path that only moves, does not stop it.
        const glyphs = () => glyphsDrawn(document.body, 300);
        const done = stampWhen(glyphs, '300 icon glyphs');
        done.catch(() => undefined); // unused (and left to time out) when the glyphs are complete synchronously
        const t0 = performance.now();
        let doneAt = 0;
        return mountOnce(<div>{range(300).map((i) => <Icon key={i}>{ICON_NAMES[i % 30]}</Icon>)}</div>, async () => {
            // Glyphs already complete after the synchronous render: no mutation follows, so take the time now.
            doneAt = glyphs() ? performance.now() : await done;
            return { allGlyphsMs: doneAt - t0 };
        }, (host) => {
            roots(host, 300, 'Icon');
            // Every glyph draws something, the same geometry per name, 30 different geometries (not 300 empty SVGs).
            must(glyphChecks(host, 300, ICON_NAMES), 'icon glyphs');
        });
    },
});
scenario('text-2000-plain', {
    run: () => mountOnce(<div>{range(2000).map((i) => <Text key={i}>{`Plain text number ${i} for ${label(i)}`}</Text>)}</div>, undefined, (host) => {
        roots(host, 2000, 'Text');
        expectThat('2000 text slots', count(host, '[data-slot="text"]') >= 2000);
        expectThat(`the last text shows "Plain text number 1999 for ${label(1999)}"`, (host.firstElementChild.lastElementChild?.textContent ?? '').includes(`Plain text number 1999 for ${label(1999)}`));
    }),
});
scenario('text-2000-markup', {
    run: () => mountOnce(<div>
        {range(2000).map((i) => (<Text key={i}>{`Text <b>number ${i}</b> with <i>markup</i> and a <a href="https://example.com/${i}">link</a>`}</Text>))}
      </div>, undefined, (host) => {
        roots(host, 2000, 'Text');
        // The markup must really be parsed into elements, or this measures plain text twice.
        expectCount('parsed <b> elements', count(host, 'b'), 2000);
        expectCount('parsed <i> elements', count(host, 'i'), 2000);
        expectCount('parsed links', count(host, 'a[href]'), 2000);
        expectThat('the last link points to /1999', host.querySelectorAll('a[href]')[1999]?.getAttribute('href') === 'https://example.com/1999');
    }),
});
