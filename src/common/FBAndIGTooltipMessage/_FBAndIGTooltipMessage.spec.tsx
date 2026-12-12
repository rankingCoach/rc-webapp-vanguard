import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { FBAndIGTooltipMessage } from './FBAndIGTooltipMessage';

it('keeps the host title and all message paragraphs in order on either surface', () => {
  const title = 'Facebook & Instagram';
  const paragraphs = ['Connect both accounts.', 'Manage your Facebook presence.', 'Publish to Instagram.'];
  const { rerender } = render(<FBAndIGTooltipMessage title={title} paragraphs={paragraphs} surface="popover" />);

  const getCopy = () => screen.getAllByText(/Facebook|Instagram|Connect/).map((text) => text.textContent);
  expect(getCopy()).toEqual([title, ...paragraphs]);

  rerender(<FBAndIGTooltipMessage title={title} paragraphs={paragraphs} surface="sheet" />);
  expect(getCopy()).toEqual([title, ...paragraphs]);
});
