import { render, screen } from '@test-utils/test-utils';
import { CloudOff } from 'lucide-react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { EmptyStateBlock } from './EmptyStateBlock';

describe('EmptyStateBlock', () => {
  it('renders the disc with the icon, title, text and actions', () => {
    render(
      <EmptyStateBlock
        testId={'esb'}
        icon={CloudOff}
        tone={'danger'}
        title={'Something went wrong.'}
        text={'Try again later.'}
        actions={<button type={'button'}>Retry</button>}
      />,
    );
    expect(screen.getByTestId('esb').getAttribute('data-slot')).toBe('empty-state-block');
    expect(screen.getByTestId('esb-icon').querySelector('svg')).not.toBeNull();
    expect(screen.queryByText('Something went wrong.')).not.toBeNull();
    expect(screen.queryByText('Try again later.')).not.toBeNull();
    expect(screen.queryByText('Retry')).not.toBeNull();
  });

  it('renders node title and text as given and leaves out missing parts', () => {
    render(<EmptyStateBlock testId={'esb'} icon={CloudOff} title={<strong>Translated</strong>} />);
    expect(screen.getByText('Translated').tagName).toBe('STRONG');
    expect(screen.getByTestId('esb').children.length).toBe(2);
  });
});
