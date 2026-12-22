/**
 * Look tokens: the knob namespaces the registry flags with `lookTokens` (`namespaces.<prefix>.lookTokens`). Their
 * tokens are unset in classic and declared only under the look switch; the default look re-tints them.
 */
export const lookTokenPrefixes = (registry) =>
  Object.entries(registry.namespaces ?? {})
    .filter(([prefix, ns]) => !prefix.startsWith('$') && typeof ns === 'object' && ns?.lookTokens)
    .map(([prefix]) => prefix);

export const isLookToken = (name, prefixes) => typeof name === 'string' && prefixes.some((prefix) => name.startsWith(prefix));
