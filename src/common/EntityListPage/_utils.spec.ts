import { describe, expect, it } from 'vitest';
import { getDefaultAlign } from './utils';

describe('getDefaultAlign', () => {
  it('right-aligns number/currency/actions', () => {
    expect(getDefaultAlign('number')).toBe('right');
    expect(getDefaultAlign('currency')).toBe('right');
    expect(getDefaultAlign('actions')).toBe('right');
  });

  it('defaults to left for other column types', () => {
    expect(getDefaultAlign('string')).toBe('left');
    expect(getDefaultAlign('custom')).toBe('left');
    expect(getDefaultAlign('date')).toBe('left');
    expect(getDefaultAlign('image')).toBe('left');
    expect(getDefaultAlign('boolean')).toBe('left');
  });

  it('defaults to left for unknown types', () => {
    expect(getDefaultAlign('nonsense')).toBe('left');
  });
});
