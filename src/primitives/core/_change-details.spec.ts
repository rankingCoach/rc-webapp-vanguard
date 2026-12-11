import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  type ChangeDetails,
  createChangeDetails,
  detailsFromEvent,
  withoutCancel,
  LEGACY_REASON_TO_CHANGE_REASON,
  type ValueChangeHandler,
} from './change-details';

describe('change-details (5.0 contract)', () => {
  it('carries reason, event and source; source defaults to programmatic', () => {
    const event = new KeyboardEvent('keydown', { key: 'Escape' });
    const details = createChangeDetails('escape-key', { event, source: 'keyboard' });
    expect(details.reason).toBe('escape-key');
    expect(details.event).toBe(event);
    expect(details.source).toBe('keyboard');
    expect(createChangeDetails('imperative').source).toBe('programmatic');
  });

  it('cancel() flips canceled once and stays canceled', () => {
    const details = createChangeDetails('item-press');
    expect(details.canceled).toBe(false);
    details.cancel();
    details.cancel();
    expect(details.canceled).toBe(true);
  });

  it('narrows event by reason', () => {
    const d = createChangeDetails('escape-key');
    expectTypeOf(d.event).toEqualTypeOf<KeyboardEvent | undefined>();
    const handler: ValueChangeHandler<string, ChangeDetails<'input-change'>> = (value, details) => {
      expectTypeOf(value).toEqualTypeOf<string>();
      expectTypeOf(details.event).toEqualTypeOf<Event | undefined>();
    };
    handler('x', createChangeDetails('input-change'));
  });

  it('maps every MUI-era reason Vanguard 4.x reported onto the ui-sdk vocabulary', () => {
    expect(LEGACY_REASON_TO_CHANGE_REASON).toEqual({
      escapeKeyDown: 'escape-key',
      backdropClick: 'outside-press',
      clickaway: 'outside-press',
      tabKeyDown: 'focus-out',
      blur: 'focus-out',
      toggleInput: 'trigger-press',
      selectOption: 'item-press',
      removeOption: 'remove-press',
      createOption: 'input-commit',
      clear: 'clear-press',
      timeout: 'timeout',
    });
  });
  it('detailsFromEvent: maps a legacy reason, unwraps a React event to the native one, infers source', () => {
    const native = new KeyboardEvent('keydown', { key: 'Escape' });
    const fromReact = detailsFromEvent('escapeKeyDown', { nativeEvent: native } as unknown as Event);
    expect(fromReact.reason).toBe('escape-key');
    expect(fromReact.event).toBe(native);
    expect(fromReact.source).toBe('keyboard');
    const click = new MouseEvent('click');
    const press = detailsFromEvent('press', click);
    expect(press.reason).toBe('press');
    expect(press.event).toBe(click);
    expect(press.source).toBe('mouse');
    expect(detailsFromEvent('imperative').source).toBe('programmatic');
  });
  it('withoutCancel: details of a component that cannot stop the change carry no cancel / canceled', () => {
    const click = new MouseEvent('click');
    const details = withoutCancel(detailsFromEvent('press', click));
    expect(details).toEqual({ reason: 'press', event: click, source: 'mouse' });
    expect('cancel' in details).toBe(false);
    expect('canceled' in details).toBe(false);
  });
});
