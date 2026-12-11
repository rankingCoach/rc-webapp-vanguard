import { devWarn } from '../_internal/dev-build';
import { DEFAULT_VANGUARD_ENVIRONMENT, useVanguardEnvironment, type VanguardEnvironment } from './VanguardEnvironment';

let hasWarned = false;

/** Spec-only: lets each test see the first warning again. */
export const resetMissingEnvironmentWarning = (): void => {
  hasWarned = false;
};

/**
 * The environment for the formatting hooks. Without a VanguardEnvironmentProvider (the context still holds the
 * defaults object itself; a provider always holds a merged copy) a development build warns once that it formats with
 * the de/EUR defaults. Silent in production (consumer's `NODE_ENV`, see dev-build.ts) and under `NODE_ENV=test`, so
 * specs that render without a provider stay quiet.
 */
export const useFormattingEnvironment = (hookName: string): VanguardEnvironment => {
  const environment = useVanguardEnvironment();
  if (environment === DEFAULT_VANGUARD_ENVIRONMENT && !hasWarned && process.env.NODE_ENV !== 'test') {
    hasWarned = true;
    devWarn(
      `Vanguard: ${hookName} ran without a VanguardEnvironmentProvider and formats with the defaults (locale ${environment.locale}, currency ${environment.currency}). Mount VanguardEnvironmentProvider at the app root and in every separate React root.`,
    );
  }
  return environment;
};
