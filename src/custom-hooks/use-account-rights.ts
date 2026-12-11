import { useVanguardEnvironment } from '@vanguard/VanguardEnvironment/VanguardEnvironment';

/**
 * rc-webapp's `@custom-hooks/use-account-rights` (same names, same answers), reading the rights from the
 * VanguardEnvironment instead of the store. rc-webapp feeds `Settings.AccountSettings.settings.rights` into it.
 */

/** Whether a right is granted; false while the rights are not known yet. */
export const useGetRight = (right: string): boolean => {
  const { rights } = useVanguardEnvironment();
  return Boolean(rights?.[right]);
};

/** Whether the account's rights have arrived at all. */
export const useAreRightsKnown = (): boolean => Boolean(useVanguardEnvironment().rights);

/** Whether the host is still fetching the rights (the environment's `rightsLoading`). */
export const useAreRightsLoading = (): boolean => useVanguardEnvironment().rightsLoading === true;

/**
 * Whether the account is known NOT to have a right: true only when the rights have arrived and say false. Use it to
 * hide or block; `!useGetRight(…)` would also hide while the rights are still loading.
 */
export const useIsRightDenied = (right: string): boolean => {
  const { rights } = useVanguardEnvironment();
  return rights ? rights[right] === false : false;
};
