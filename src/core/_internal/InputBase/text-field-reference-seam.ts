import type React from 'react';
import { createContext } from 'react';

/**
 * Test seam (internal, no public contract). Parity specs and stories render a frozen MUI TextField reference next to the
 * own field; since the MUI removal (owner decision 2026-11-29) the product never imports MUI, so a test-side provider
 * supplies MUI's TextField here. `mode: 'unmodelled'` sends only the fields the removed MUI route used to take (MUI-only
 * props) to MUI, exactly as before; `mode: 'all'` sends every field. Default `null`: the own field always renders.
 */
export interface TextFieldReference {
  component: React.ComponentType<Record<string, unknown>>;
  mode: 'unmodelled' | 'all';
}

export const TextFieldReferenceContext = createContext<TextFieldReference | null>(null);
