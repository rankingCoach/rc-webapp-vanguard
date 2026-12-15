// Mount scenarios of plan 02 §5: many instances of one component, measured with <Profiler> actualDuration.
import { Button } from '@rankingcoach/vanguard/Button';
import { CheckBox } from '@rankingcoach/vanguard/CheckBox';
import { Icon, IconNames } from '@rankingcoach/vanguard/Icon';
import { Input } from '@rankingcoach/vanguard/Input';
import { Select } from '@rankingcoach/vanguard/Select';
import { Text } from '@rankingcoach/vanguard/Text';

import { label, mountOnce, scenario, stampWhen } from './harness';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const SELECT_OPTIONS = range(8).map((i) => ({ key: i, value: `v${i}`, title: label(i) }));

scenario('mount-button-500', {
  run: () => mountOnce(<div>{range(500).map((i) => <Button key={i}>{label(i)}</Button>)}</div>),
});

scenario('mount-input-200', {
  run: () => mountOnce(<div>{range(200).map((i) => <Input key={i} label={label(i)} defaultValue={`value ${i}`} />)}</div>),
});

scenario('mount-checkbox-200', {
  run: () => mountOnce(<div>{range(200).map((i) => <CheckBox key={i} label={label(i)} defaultChecked={i % 2 === 0} />)}</div>),
});

scenario('mount-select-closed-100', {
  run: () =>
    mountOnce(<div>{range(100).map((i) => <Select key={i} label={label(i)} options={SELECT_OPTIONS} value={`v${i % 8}`} />)}</div>),
});

// 300 icons of 30 names: time from the render call until every glyph is in the DOM (the glyphs load through import();
// MutationObserver stamp, not frame-bound).
// The first warm-up run is the cold load (chunks fetched); it is kept as `first` in the result, not in the median.
const ICON_NAMES = (Object.values(IconNames) as IconNames[]).slice(0, 30);
scenario('icon-300x30', {
  run: async () => {
    const glyphs = () => document.querySelectorAll('[data-perf-host] [data-slot="icon"] svg').length === 300;
    const done = stampWhen(glyphs, '300 icon glyphs');
    done.catch(() => undefined); // unused (and left to time out) when the glyphs are complete synchronously
    const t0 = performance.now();
    let doneAt = 0;
    return mountOnce(<div>{range(300).map((i) => <Icon key={i}>{ICON_NAMES[i % 30]}</Icon>)}</div>, async () => {
      // Glyphs already complete after the synchronous render: no mutation follows, so take the time now.
      doneAt = glyphs() ? performance.now() : await done;
      return { allGlyphsMs: doneAt - t0 };
    });
  },
});

scenario('text-2000-plain', {
  run: () => mountOnce(<div>{range(2000).map((i) => <Text key={i}>{`Plain text number ${i} for ${label(i)}`}</Text>)}</div>),
});

scenario('text-2000-markup', {
  run: () =>
    mountOnce(
      <div>
        {range(2000).map((i) => (
          <Text key={i}>{`Text <b>number ${i}</b> with <i>markup</i> and a <a href="https://example.com/${i}">link</a>`}</Text>
        ))}
      </div>,
      async (host) => {
        // The markup must really be parsed into elements, or this measures plain text twice.
        if (host.querySelectorAll('b').length !== 2000 || host.querySelectorAll('a[href]').length !== 2000) {
          throw new Error('perf: Text did not render the markup');
        }
      },
    ),
});
