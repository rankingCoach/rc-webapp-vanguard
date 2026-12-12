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
- Only DOM ancestors are composited, and paint outside that chain is never certified: a `::before`/`::after` on
  the chain that paints (fill, image, shadow, border), or any other element painting at the text by its own box or
  its `::before`/`::after` (positioned sibling or layer, portal backdrop, overlay above), throws `ContrastLayerError` (a `ContrastVerdictError`). The
  text must be in the viewport for this hit test; `pointer-events: none` layers are not hit-tested.
- Where layers paint the backing, use `await readContrastOrGlyphs(el)` (`./contrast-glyphs`): the DOM reading when
  there is one (`method: 'dom'`), else the rendered-glyph ratio from `storybook-glyph-paint.ts` (`method: 'glyph'`).
- Chromium keeps legacy `rgba()` alpha in 8 bits (0.5 → 128/255), so translucent results can differ from the
  exact maths by one 8-bit step; this matches what is painted.

## Under every host theme

```ts
import { readContrastInHostThemes, readHostThemes, readHostThemesAsync } from '@test-utils/host-themes/host-themes';

const readings = readContrastInHostThemes(label); // { hostlessLight, hostlessDark, storybookLight, …, directChannelDarkEnabledDark }
for (const [mode, { ratio }] of Object.entries(readings)) expect.soft(ratio, mode).toBeGreaterThanOrEqual(4.5);

readHostThemes(() => getComputedStyle(content).backgroundColor, { themes: ['hostless', 'directChannelShipped'], schemes: ['light'] });

// Reads that await (rendered glyphs): each mode stays applied across the await.
const glyphs = await readHostThemesAsync(() => readContrastOrGlyphs(label));
```

| theme | what it is |
|---|---|
| `hostless` | no host sheet; `.storybook/theming.css` disabled (library fallbacks) |
| `storybook` | the stock Storybook theme (`.storybook/theming.css`) |
| `directChannelShipped` | rc-webapp Direct Channel compiled as shipped (`$generateDark: false`) |
| `directChannelDarkEnabled` | the same with `$generateDark: true` (`light-dark()` tokens, `[data-color-scheme=dark]`) |

Each theme runs in light and dark (root `color-scheme` + `data-color-scheme`, as the toolbar and the host app set
them); `body[data-design-language]` stays as the story set it, so combine with `readPresetStyles` inside `read` for
looks. Each mode first asserts its sheets really apply: the stock pass re-enables the stock sheet even when the
toolbar switched it off (`media="not all"`) and requires the stock `--p100` on `:root`; the other modes require the
stock sheet off and their own sheet live. A mode that cannot be set up throws `HostThemeUnavailableError` instead of
reporting. Everything (sheets, media, scheme, injected style) is restored afterwards; an error is prefixed with its
mode.

## The rc sheets

The Direct Channel themes are the tracked rc-webapp compiles in `.storybook/rc-themes/` that the Storybook
**Host theme** toolbar also offers (`direct-channel`, `direct-channel-dark`); refresh them with
`scripts/refresh-rc-themes.mjs` (see the README). A sheet picked in that toolbar is switched off while the runner
measures. In the spec project (jsdom) CSS content is blank, so the runner throws `HostThemeUnavailableError` there
instead of measuring nothing.

## Known limit: the Host theme toolbar in a static Storybook build

The toolbar (`.storybook/rc-host-theme.ts`) finds the stock sheet by Vite's dev-only `data-vite-dev-id` marker. In a
static build (`storybook build`) `.storybook/theming.css` is bundled into the preview stylesheet with the tokens and
mui-compat, so no element carries the marker and the sheet cannot be switched off alone: picking an rc theme there
layers it over the stock theme instead of replacing it (stock-only tokens leak through). Use the toolbar in
`storybook dev`. The runner above is unaffected: story tests always run against the dev server, and every mode
asserts its sheets apply (a missing stock sheet throws `HostThemeUnavailableError`). Fixing this needs the stock
theme split out of the preview bundle (review 48 F4, second point).
