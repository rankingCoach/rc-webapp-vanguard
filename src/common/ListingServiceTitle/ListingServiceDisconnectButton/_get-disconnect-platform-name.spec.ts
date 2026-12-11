import { describe, expect, it } from 'vitest';
import { getDisconnectPlatformNameFromButtonText } from './get-disconnect-platform-name';

describe('getDisconnectPlatformNameFromButtonText', () => {
  it('takes the platform from a button text that names it', () => {
    expect(getDisconnectPlatformNameFromButtonText('Disconnect Facebook')).toBe('Facebook');
  });

  // X and LinkedIn label their button "Disconnect": the confirm title read "Disconnect Disconnect?"
  it('names no platform for a bare Disconnect', () => {
    expect(getDisconnectPlatformNameFromButtonText('Disconnect')).toBeUndefined();
    expect(getDisconnectPlatformNameFromButtonText('Disconnect ')).toBeUndefined();
  });

  it('names no platform without a button text', () => {
    expect(getDisconnectPlatformNameFromButtonText(undefined)).toBeUndefined();
    expect(getDisconnectPlatformNameFromButtonText('')).toBeUndefined();
  });

  it('keeps a platform name of several words', () => {
    expect(getDisconnectPlatformNameFromButtonText('Disconnect Google Business Profile')).toBe(
      'Google Business Profile',
    );
  });
});
