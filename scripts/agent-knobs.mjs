/**
 * The component knobs (`--vgk-*`) as a shipped list (A1e §2): docs/theme/knobs.md, from the knobs registry
 * (src/vanguard-config/knobs.registry.json). Per component, each knob's custom property and its value in the default
 * look: light, and dark where the default look gives it another one. Values are the registry's (the same rule as the
 * role tokens in agent-surface.mjs `themeFacts`): light = the default look's overlay value, else the design-language
 * value; dark = the overlay's own dark value where it has one, else the design-language dark value unless the knob is
 * `darkFixed`.
 *
 * The component of a knob is the folder of the Sass file that declares it (`source.file`, e.g. src/core/Button/…):
 * the registry ties a knob to that file, not to an export. A folder whose name is a documented export gets its knobs
 * on that page; the others (shared internals such as InputBase, families such as CustomModals) only in this list.
 */
import fs from 'node:fs';
import path from 'node:path';

export const KNOBS_FILE = 'docs/theme/knobs.md';
const PREFIX = '--vgk-';

const plainCss = (v) => (typeof v === 'string' && !/#\{|\$[a-z]/i.test(v) ? v : null);

/** Component (folder) of a knob: the last PascalCase folder of its Sass file, else the file's base name. */
const componentOf = (file = '') => {
  const folders = file.split('/').slice(0, -1).filter((f) => /^[A-Z][A-Za-z0-9]*$/.test(f));
  if (folders.length) return folders[folders.length - 1];
  const base = path.basename(file).replace(/\.(module\.)?s?css$|\.json$/, '');
  return base === 'knobs.registry' ? 'Shared' : base.replace(/^_/, '');
};

/**
 * Knob facts: { count, components: [{ name, file, knobs: [{ id, var, light, dark }] }] }, sorted; null without the
 * registry.
 */
export const knobFacts = (root, css = null) => {
  const registryPath = path.join(root, 'src', 'vanguard-config', 'knobs.registry.json');
  if (!fs.existsSync(registryPath)) return null;
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const all = Array.isArray(registry.knobs) ? registry.knobs : Object.values(registry.knobs ?? {});
  const byComponent = new Map();
  let count = 0;
  for (const k of all) {
    if (typeof k.var !== 'string' || !k.var.startsWith(PREFIX)) continue;
    count += 1;
    const light = plainCss(k.default ?? k.designLanguage);
    const darkRaw = plainCss(k.default !== undefined ? k.defaultDark : k.darkFixed !== undefined ? undefined : k.dark);
    const name = componentOf(k.source?.file);
    if (!byComponent.has(name)) byComponent.set(name, { name, files: new Set(), knobs: [] });
    const c = byComponent.get(name);
    if (k.source?.file) c.files.add(k.source.file);
    c.knobs.push({ id: k.id, var: k.var, light, ...(darkRaw && darkRaw !== light ? { dark: darkRaw } : {}), ...(k.cobrandVar ? { cobrandVar: k.cobrandVar } : {}) });
  }
  // Where the flat sheet declares them: on the switch element, or nowhere (the component's own fallback applies).
  let declared = null;
  if (css) {
    declared = new Set();
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/^\s*(?:@media[^{]*\{\s*)?(?::root\[[^\]]*\]\s+)?body\[data-design-language/.test(m[1])) continue;
      for (const d of m[2].matchAll(/(--vgk-[\w-]+)\s*:/g)) declared.add(d[1]);
    }
  }
  const components = [...byComponent.values()]
    .map((c) => ({ name: c.name, files: [...c.files].sort(), knobs: c.knobs.sort((a, b) => a.var.localeCompare(b.var, 'en')) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const undeclared = declared ? components.flatMap((c) => c.knobs.filter((k) => !declared.has(k.var)).map((k) => k.var)) : null;
  return { count, components, ...(undeclared ? { onSwitch: count - undeclared.length, undeclared } : {}) };
};

const cell = (v) => (v == null ? '' : `\`${String(v).replace(/\|/g, '\\|')}\``);

/** Rows of one component's knobs (a markdown table). */
export const knobRows = (knobs) => [
  '| Custom property | Default look (light) | Dark, where it differs |',
  '|---|---|---|',
  ...knobs.map((k) => `| \`${k.var}\` | ${cell(k.light)} | ${cell(k.dark)} |`),
];

/** docs/theme/knobs.md. `pages`: names that have a page in docs/components, for links. */
export const knobsDoc = (facts, { marker, pages = new Set() } = {}) => {
  const lines = [
    `<!-- ${marker}. Do not edit. -->`,
    '',
    '# Component knobs (`--vgk-*`)',
    '',
    `${facts.count} custom properties in ${facts.components.length} groups. Each component reads its own knobs.${facts.undeclared ? ` The looks declare ${facts.onSwitch} of them on the switch element (\`body[data-design-language]\`); ${facts.undeclared.length} are declared nowhere and the component's own fallback applies until a host sets them.` : ''} A host sets a knob on the switch element (in \`@layer vanguard.config\` with the layered sheet) to change that component everywhere. Values below are the default look's; \`var(--vgk-role-*)\` values follow the role tokens of the look (docs/theme/host-theme.template.css).`,
    '',
    'A group is the component folder of the Sass file that declares the knob. Groups without a page are shared internals or families of components.',
    '',
  ];
  for (const c of facts.components) {
    lines.push(`## ${c.name}${pages.has(c.name) ? ` ([page](../components/${c.name}.md))` : ''}`, '', `${c.knobs.length} knobs.`, '', ...knobRows(c.knobs), '');
  }
  return `${lines.join('\n').trimEnd()}\n`;
};

/**
 * Radius knobs whose default-look value is a literal (no `var()`): the controls that do not follow the radius role
 * tokens. `cobrandFirst`: the flat sheet reads the knob's co-brand variable before the knob
 * (`var(--buttons-border-radius, var(--vgk-button-radius, …))`), so setting either changes the control.
 */
export const literalRadiusKnobs = (facts, css = '') =>
  facts.components.flatMap((c) =>
    c.knobs
      .filter((k) => /radius/.test(k.var) && k.light && !/var\(/.test(k.light))
      .map((k) => {
        const esc = (v) => v.replace(/[-]/g, '\\-');
        const cobrandFirst = Boolean(k.cobrandVar && new RegExp(`var\\(${esc(k.cobrandVar)},\\s*var\\(${esc(k.var)}[,)]`).test(css));
        return { component: c.name, var: k.var, value: k.light, ...(k.cobrandVar ? { cobrandVar: k.cobrandVar, cobrandFirst } : {}) };
      }),
  );
