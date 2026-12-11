import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { renderHook, waitFor } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';

describe('RacetrackAnimation assets', () => {
  it.each(['landingpage/tracks.svg', 'landingpage/mouse-racer.svg'])(
    'ships %s without a host resolver',
    async (asset) => {
      const { result } = renderHook(() => useDynamicImport(asset));
      await waitFor(() => expect(result.current.loading).toBe(false));
      expect(result.current.SvgIcon).not.toBe('');
    },
  );
});
