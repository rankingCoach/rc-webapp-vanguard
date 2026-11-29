import '@testing-library/jest-dom/vitest';

import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { useVanguardTypography } from '../../primitives/react/typography-context';
import { Button } from '../Button/Button';
import { VanguardThemeProvider } from './VanguardThemeProvider';

const TypographyProbe = () => <span data-testid="probe">{useVanguardTypography()}</span>;

describe('VanguardThemeProvider', () => {
  test('selects the Vanguard typography for its subtree (no MUI theme since the MUI removal)', () => {
    render(
      <VanguardThemeProvider>
        <TypographyProbe />
      </VanguardThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('vanguard');
  });

  test('renders Vanguard components inside it', () => {
    render(
      <VanguardThemeProvider>
        <Button testId="themed-button">Save</Button>
      </VanguardThemeProvider>,
    );
    expect(screen.getByTestId('themed-button')).toBeInTheDocument();
  });
});
