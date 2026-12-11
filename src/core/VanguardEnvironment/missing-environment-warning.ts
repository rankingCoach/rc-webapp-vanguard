import { devWarn } from '../_internal/dev-build';
import {
  useIsVanguardEnvironmentProvided,
  useVanguardEnvironment,
  type VanguardEnvironment,
} from './VanguardEnvironment';

let hasWarned = false;

/** Spec-only: lets each test see the first warning again. */
export const resetMissingEnvironmentWarning = (): void => {
  hasWarned = false;
};

/**
 * The environment for the formatting hooks. Without a VanguardEnvironmentProvider a development build warns once that
 * the hook formats with the defaults, naming only the defaults it uses (`defaultsUsed`); a call that uses none (explicit
 * arguments) neither warns nor spends the one warning (R1 review 8 finding 6). Silent in production (consumer's
 * `NODE_ENV`, see dev-build.ts) and under `NODE_ENV=test`, so specs that render without a provider stay quiet.
 */
export const useFormattingEnvironment = (
  hookName: string,
  defaultsUsed: ReadonlyArray<'locale' | 'currency'>,
): VanguardEnvironment => {
  const environment = useVanguardEnvironment();
  const provided = useIsVanguardEnvironmentProvided();
  if (!provided && defaultsUsed.length > 0 && !hasWarned && process.env.NODE_ENV !== 'test') {
    hasWarned = true;
    const defaults = defaultsUsed.map((key) => `${key} ${environment[key]}`).join(', ');
    devWarn(
      `Vanguard: ${hookName} ran without a VanguardEnvironmentProvider and formats with the defaults (${defaults}). Mount VanguardEnvironmentProvider at the app root and in every separate React root.`,
    );
  }
  return environment;
};
