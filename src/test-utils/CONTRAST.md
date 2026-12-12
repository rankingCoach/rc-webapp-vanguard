# Contrast helper and host-theme runner (stories only)

Browser-only test utils for Storybook stories (`--project storybook`). Self-tests: `src/test-utils/_contrast.stories.tsx`.

## Measure one element

```ts
import { readContrast } from '@test-utils/contrast';

const { ratio, text, backing, ink } = readContrast(canvas.getByText('Selected label'));
expect.soft(ratio, `${text} on ${backing}`).toBeGreaterThanOrEqual(4.5);
```

- Text paint is `-webkit-text-fill-color` (defaults to `color`). The backing is composited from the element up
  through every ancestor onto the root canvas (`Canvas` for the root colour scheme): translucent fills blend,
  `opacity` < 1 fades the subtree (text included) as a group.
- Colours are computed values, so `light-dark()`, `color-mix()`, `var()` and oklab/oklch/lab/display-p3 are already
  resolved; they are converted to sRGB (clipped) with relative colour syntax.
- No guessed verdicts: `background-image` (gradients, images), `mix-blend-mode`, `filter`, `backdrop-filter`,
  `mask-image`, `background-clip: text`, hidden or detached elements throw `ContrastVerdictError` naming the node.
- Only DOM ancestors are composited. For a backing painted by positioning (sibling, portal backdrop), pass
  `{ canvas: '<colour>' }`.
- Chromium keeps legacy `rgba()` alpha in 8 bits (0.5 → 128/255), so translucent results can differ from the
  exact maths by one 8-bit step; this matches what is painted.

## Under every host theme

```ts
import { readContrastInHostThemes, readHostThemes } from '@test-utils/host-themes/host-themes';

const readings = readContrastInHostThemes(label); // { hostlessLight, hostlessDark, storybookLight, …, directChannelDarkEnabledDark }
for (const [mode, { ratio }] of Object.entries(readings)) expect.soft(ratio, mode).toBeGreaterThanOrEqual(4.5);

readHostThemes(() => getComputedStyle(content).backgroundColor, { themes: ['hostless', 'directChannelShipped'], schemes: ['light'] });
```

| theme | what it is |
|---|---|
| `hostless` | no host sheet; `.storybook/theming.css` disabled (library fallbacks) |
| `storybook` | the stock Storybook theme (`.storybook/theming.css`) |
| `directChannelShipped` | rc-webapp Direct Channel compiled as shipped (`$generateDark: false`) |
| `directChannelDarkEnabled` | the same with `$generateDark: true` (`light-dark()` tokens, `[data-color-scheme=dark]`) |

Each theme runs in light and dark (root `color-scheme` + `data-color-scheme`, as the toolbar and the host app set
them); `body[data-design-language]` stays as the story set it, so combine with `readPresetStyles` inside `read` for
looks. Everything (sheets, scheme, injected style) is restored afterwards; an error is prefixed with its mode.

## The Direct Channel sheets (not in git)

They are compiled from rc-webapp's read-only theme sources into `src/test-utils/host-themes/.generated/`, which
ignores itself:

```sh
HOST_THEME_SASS=<dir of a sass >= 1.79 package> \
  node src/test-utils/host-themes/compile-host-themes.mjs <rc-webapp>/html/theming
```

rc's theme needs Dart Sass >= 1.79 (`color.to-space`); this repo pins 1.62, so point `HOST_THEME_SASS` at
rc-webapp's `node_modules/sass` (1.79.6) or the `sass@1.97.3` that `npm exec` caches (what C1's audit uses). Same
inputs as `inventory/c1-shadcn-audit/audit.py`. Without the sheets, the two Direct Channel themes throw
`HostThemeUnavailableError` with this command; `{ skipUnavailable: true }` leaves them out and
`availableHostThemes()` lists what this checkout can run.

The tracked `theming/direct-channel/direct-channel.min.css` is **not** used: it is not today's Direct Channel
(`--p100: #f1f9ff`, the stock Storybook tint, against `#ddf0f5` compiled from rc-webapp).
