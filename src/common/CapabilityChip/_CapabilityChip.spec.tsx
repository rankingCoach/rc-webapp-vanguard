import '@testing-library/jest-dom/vitest';
import { renderWithDesignLanguage, screen, within } from '@test-utils/test-utils';
import { expect, it } from 'vitest';
import { CapabilityChip } from './CapabilityChip';

it.each([false, true])('shows the localized capability and level in look %s', (designLanguage) => {
  renderWithDesignLanguage(
    designLanguage,
    <CapabilityChip
      capabilityLabel="Files"
      levelLabel="Read only"
      icon={<span data-testid="files-icon" />}
      isAboveReading={false}
      testId="files-chip"
    />,
  );
  const chip = screen.getByTestId('files-chip');
  expect(chip).toHaveTextContent('Files · Read only');
  expect(within(chip).getByTestId('files-icon')).toBe(chip.firstElementChild);
});
