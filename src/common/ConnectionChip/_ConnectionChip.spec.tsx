import '@testing-library/jest-dom/vitest';
import styles from './ConnectionChip.module.scss';
import { renderWithDesignLanguage, screen, waitFor, within } from '@test-utils/test-utils';
import { IconNames } from '@vanguard/Icon';
import { expect, it } from 'vitest';
import { ConnectionChip } from './ConnectionChip';

it.each([false, true])('keeps chip content and tone when design language is %s', async (designLanguage) => {
  renderWithDesignLanguage(
    designLanguage,
    <>
      <ConnectionChip text="Team of the location" testId="team" />
      <ConnectionChip
        text="%owner% only"
        replacements={{ owner: 'Example owner' }}
        tone="accent"
        icon={IconNames.lock}
        leading={<span data-testid="custom-mark" aria-hidden="true" />}
        isStrong
        testId="private"
      />
    </>,
  );
  expect(screen.getByTestId('team')).toHaveTextContent('Team of the location');
  expect(screen.getByTestId('team')).toHaveClass(styles.neutral);
  const privateChip = screen.getByTestId('private');
  expect(privateChip).toHaveTextContent('Example owner only');
  expect(privateChip).toHaveClass(styles.accent, styles.strong);
  expect(within(privateChip).getByTestId('custom-mark')).toBe(privateChip.firstElementChild);
  await waitFor(() => {
    expect(privateChip.querySelector('[data-slot="icon"]')).toHaveAttribute('data-icon', IconNames.lock);
  });
});
