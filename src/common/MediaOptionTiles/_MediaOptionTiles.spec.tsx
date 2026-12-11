import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { MediaOptionTiles, MediaOptionTilesOption } from './MediaOptionTiles';

type TestShape = '1:1' | '16:9';

const options: MediaOptionTilesOption<TestShape>[] = [
  { value: '1:1', labelText: 'Square', infoText: 'Profile pictures', glyph: <svg data-testid={'squareGlyph'} /> },
  { value: '16:9', labelText: 'Wide', glyph: <svg data-testid={'wideGlyph'} /> },
];

const renderTiles = (value: TestShape, onChange = vi.fn(), disabled = false) =>
  render(
    <MediaOptionTiles
      name={'testShape'}
      groupLabel={'Shape'}
      value={value}
      options={options}
      disabled={disabled}
      onChange={onChange}
      testId={'testShape'}
    />,
  );

describe('MediaOptionTiles component tests', () => {
  // The tiles are real radios: that is the whole reason the component hand-rolls the markup instead of
  // taking Vanguard's bordered RadioButtonGroup, so it is the thing worth pinning down.
  test('renders one radio input per option, all in the same group', () => {
    const { container } = renderTiles('1:1');
    const radios = container.querySelectorAll<HTMLInputElement>('input[type=radio]');

    expect(radios).toHaveLength(2);
    expect(Array.from(radios).every((radio) => radio.name === 'testShape')).toBe(true);
  });

  test('checks only the radio whose value matches', () => {
    const { container } = renderTiles('16:9');
    const radios = container.querySelectorAll<HTMLInputElement>('input[type=radio]');

    expect(radios[0].checked).toBe(false);
    expect(radios[1].checked).toBe(true);
  });

  test("reports the picked option's value on click", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { getByText } = renderTiles('1:1', onChange);

    await user.click(getByText('Wide'));

    expect(onChange).toHaveBeenCalledWith('16:9');
  });

  // The drawing is the point of the tile variant — a tile with no glyph is the bug this catches.
  test("renders each option's glyph", () => {
    const { getByTestId } = renderTiles('1:1');

    expect(getByTestId('squareGlyph')).toBeInTheDocument();
    expect(getByTestId('wideGlyph')).toBeInTheDocument();
  });

  test('disables every radio when disabled', () => {
    const { container } = renderTiles('1:1', vi.fn(), true);
    const radios = container.querySelectorAll<HTMLInputElement>('input[type=radio]');

    expect(Array.from(radios).every((radio) => radio.disabled)).toBe(true);
  });
});
