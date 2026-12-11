import { createContext } from 'react';
import { type ResolvedVanguardConfig, resolveVanguardConfig } from './vanguard-config';

/** No config anywhere: a module constant, so components that read it never re-render because of it. */
export const NO_CONFIG: ResolvedVanguardConfig = Object.freeze(resolveVanguardConfig());

/**
 * The resolved config. Its own module without the token CSS import, so helpers (is-design-language) can read the
 * configured preset without pulling the stylesheet into their import graph.
 */
export const VanguardConfigContext = createContext<ResolvedVanguardConfig>(NO_CONFIG);
