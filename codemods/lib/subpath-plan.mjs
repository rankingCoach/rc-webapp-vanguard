import fs from 'node:fs';
import path from 'node:path';

const STATEMENT = /export\s+(type\s+)?\{([^}]*)\}\s+from\s+'([^']+)';/g;
// Group config, helpers and hooks separately. The ambient-activity hook stays root-only.
const COMPONENT_DIR = /^\.\/((?:core|common)\/[^/]+|vanguard-config(?=\/)|helpers(?=\/)|custom-hooks(?=\/)(?!\/use-ambient-active))/;
const GROUP_NAMES = { 'vanguard-config': 'config', helpers: 'helpers', 'custom-hooks': 'hooks' };
const subpathName = (dir) => GROUP_NAMES[dir] ?? dir.split('/')[1];

/** Per exported component directory: its subpath name, value exports and the index.ts statements to mirror. */
export const subpathPlan = (root) => {
  const source = fs.readFileSync(path.join(root, 'src/index.ts'), 'utf8');
  const plan = new Map();
  for (const [, typeOnly, body, mod] of source.matchAll(STATEMENT)) {
    const dir = COMPONENT_DIR.exec(mod)?.[1];
    if (!dir) continue;
    const entry = plan.get(dir) ?? { dir, name: subpathName(dir), values: [], statements: [] };
    for (const raw of body.split(',').map((s) => s.trim()).filter(Boolean)) {
      if (typeOnly || raw.startsWith('type ')) continue;
      entry.values.push(raw.split(/\s+as\s+/).pop());
    }
    entry.statements.push({ typeOnly: Boolean(typeOnly), body: body.replace(/\s+/g, ' ').trim(), mod });
    plan.set(dir, entry);
  }
  return [...plan.values()];
};
