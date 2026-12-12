import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AiVisibilityLoading } from './AiVisibilityLoading';

describe('AiVisibilityLoading', () => {
  it('renders the host page copy and preserves the report skeleton geometry', () => {
    render(<AiVisibilityLoading title="AI Visibility" description="See how AI describes your business." />);

    expect(screen.getByText('AI Visibility')).toBeInTheDocument();
    expect(screen.getByText('See how AI describes your business.')).toBeInTheDocument();
    const placeholders = screen.getAllByTestId('Skeleton');
    expect(placeholders.map((item) => item.style.height)).toEqual([
      '180px', '20px', '160px', '160px', '160px', '160px',
      '20px', '120px', '120px', '120px', '120px', '20px', '300px',
    ]);
    expect(placeholders[0]).toHaveStyle({ borderRadius: '16px', width: '100%' });
  });
});
