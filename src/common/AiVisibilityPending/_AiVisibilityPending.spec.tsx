import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AiVisibilityPending, type AiVisibilityPendingProps } from './AiVisibilityPending';

const mainProps = {
  title: 'The AI Visibility Audit is in progress.',
  sections: [
    { id: 'overall', title: 'Overall AI Visibility', description: 'See how often models recommend your business.' },
    { id: 'models', title: 'Model results', description: 'Compare results across AI models.' },
  ],
  activeSectionId: 'overall',
  preview: { loading: true },
} satisfies Partial<AiVisibilityPendingProps>;

describe('AiVisibilityPending', () => {
  it('renders the full copy and reports a different section before replacing the controlled preview', () => {
    const onSectionChange = vi.fn();
    const props = { ...mainProps, mode: 'full', intro: 'Your score will update when ready.', onSectionChange } as const;
    const { rerender } = render(<AiVisibilityPending {...props}><p>Audit FAQ</p></AiVisibilityPending>);

    expect(screen.getByRole('heading', { name: mainProps.title })).toBeInTheDocument();
    expect(screen.getByText('Your score will update when ready.')).toBeInTheDocument();
    expect(screen.getByText('Audit FAQ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Overall AI Visibility', expanded: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Model results', expanded: false }));
    expect(onSectionChange).toHaveBeenCalledWith('models');
    expect(screen.getByRole('button', { name: 'Model results', expanded: false })).toBeInTheDocument();

    rerender(<AiVisibilityPending {...props} activeSectionId="models"><p>Audit FAQ</p></AiVisibilityPending>);
    expect(screen.getByRole('button', { name: 'Model results', expanded: true })).toBeInTheDocument();
  });

  it('offers the host action in compact mode', () => {
    const onSeeFull = vi.fn();
    render(
      <AiVisibilityPending
        {...mainProps}
        mode="compact"
        seeFullLabel="See full"
        onSeeFull={onSeeFull}
        onSectionChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'See full' }));
    expect(onSeeFull).toHaveBeenCalledOnce();
    expect(screen.queryByText('Audit FAQ')).not.toBeInTheDocument();
  });
});
