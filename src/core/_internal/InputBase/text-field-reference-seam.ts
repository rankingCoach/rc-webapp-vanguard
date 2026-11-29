import type React from 'react';
import { createContext } from 'react';

/**
 * Test seam (internal, no public contract). Parity stories render a frozen MUI TextField reference next to the own field;
 * since the MUI removal (owner decision 2026-11-29) the product never imports MUI, so a test-side provider supplies the
 * MUI TextField here. Default `null`: the own field always renders.
 */
export const TextFieldReferenceContext = createContext<React.ComponentType<Record<string, unknown>> | null>(null);
