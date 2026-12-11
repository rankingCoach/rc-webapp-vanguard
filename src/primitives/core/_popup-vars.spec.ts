import { describe, expect, it } from 'vitest';
import { anchoredPopupVars, popoverPopupVars, sideOfPlacement } from './popup-vars';

/**
 * UI SDK popup contract (arch stream gap 2, review row 7): every popup carries `--anchor-width` and
 * `--available-height`, and its side. Values only: Vanguard's own CSS does not consume them yet.
 */
const anchor = { top: 100, bottom: 140, left: 20, right: 140, width: 120, height: 40 };

describe('sideOfPlacement', () => {
  it.each([
    ['bottom', 'bottom'],
    ['bottom-start', 'bottom'],
    ['top-end', 'top'],
    ['left', 'left'],
    ['right-start', 'right'],
  ] as const)('%s → %s', (placement, side) => {
    expect(sideOfPlacement(placement)).toBe(side);
  });
});

describe('anchoredPopupVars (Popper placement model)', () => {
  it('bottom: anchor width, space below the anchor', () => {
    expect(anchoredPopupVars(anchor, 'bottom-start', 800)).toEqual({
      side: 'bottom',
      anchorWidth: '120px',
      availableHeight: '660px',
    });
  });
  it('top: space above the anchor', () => {
    expect(anchoredPopupVars(anchor, 'top', 800).availableHeight).toBe('100px');
  });
  it('left/right: the whole viewport height', () => {
    expect(anchoredPopupVars(anchor, 'right', 800).availableHeight).toBe('800px');
  });
  it('never negative (anchor scrolled out of view)', () => {
    expect(anchoredPopupVars({ ...anchor, top: -300, bottom: -260 }, 'top', 800).availableHeight).toBe('0px');
  });
});

describe('popoverPopupVars (Popover/Menu origin model)', () => {
  it('below the anchor: side bottom, space from the paper top to the viewport margin', () => {
    expect(popoverPopupVars(anchor, { top: 140, height: 200 }, 800, 16)).toEqual({
      side: 'bottom',
      anchorWidth: '120px',
      availableHeight: '644px',
    });
  });
  it('fully above the anchor: side top, space above the anchor minus the margin', () => {
    expect(popoverPopupVars(anchor, { top: 0, height: 100 }, 800, 16)).toEqual({
      side: 'top',
      anchorWidth: '120px',
      availableHeight: '84px',
    });
  });
  it('a zero-height popup at the anchor top (not laid out yet) is not above it', () => {
    expect(popoverPopupVars(anchor, { top: 100, height: 0 }, 800, 16).side).toBe('bottom');
  });
  it('overlapping the anchor (MUI Menu default origins): side bottom, measured from the paper top', () => {
    expect(popoverPopupVars(anchor, { top: 100, height: 200 }, 800, 16).side).toBe('bottom');
  });
});
