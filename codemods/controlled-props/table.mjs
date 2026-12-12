/** Renders ./rules.mjs as the markdown table in codemods/parity-contracts.md (a spec keeps them equal). */
import { EXCLUDED, RULES } from './rules.mjs';

const argText = (args) =>
  args.length
    ? args.map((a) => (a === null ? '— (removed)' : a.replace(/^wrap:(.*)$/, '{ $1: next }'))).join(', ')
    : '()';

export const renderRulesTable = () => {
  const rows = [
    '| Component | Prop renames | Old callback → new callback | Old arguments, from `(next, details)` |',
    '|---|---|---|---|',
  ];
  for (const { component, props, handlers } of RULES) {
    const renames =
      Object.entries(props)
        .map(([a, b]) => `\`${a}\` → \`${b}\``)
        .join(', ') || '–';
    if (!handlers.length) rows.push(`| ${component} | ${renames} | – | – |`);
    for (const h of handlers) {
      const cb = h.removeLiteral
        ? `\`${h.from}\`: removed when literal, else manual`
        : h.manual
          ? `\`${h.from}\`: manual`
          : `\`${h.from}\` → \`${h.to}\`${h.open ? ' (on close only)' : ''}`;
      const args = h.manual ? h.manual : argText(h.args);
      rows.push(`| ${component} | ${renames} | ${cb} | ${args} |`);
    }
  }
  for (const [component, props] of Object.entries(EXCLUDED))
    rows.push(`| ${component} | – | ${props.map((p) => `\`${p}\``).join(', ')}: unchanged (D8) | – |`);
  return rows.join('\n');
};
