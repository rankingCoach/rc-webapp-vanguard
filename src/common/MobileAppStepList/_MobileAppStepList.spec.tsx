import '@testing-library/jest-dom/vitest';
import { render, screen, within } from '@test-utils/test-utils';
import { expect, it } from 'vitest';
import { MobileAppStepList } from './MobileAppStepList';

it('renders ordered steps with decorative numbers and replaces the app name in bold text', () => {
  render(
    <MobileAppStepList
      steps={['Open <b>%appName%</b>', 'Sign in']}
      appName="Example App"
      className="invite-steps"
      testId="invite-steps"
    />,
  );
  const list = screen.getByRole('list');
  expect(list.tagName).toBe('OL');
  expect(list).toHaveClass('invite-steps');
  expect(list).toHaveAttribute('data-testid', 'invite-steps');

  const [first, second] = within(list).getAllByRole('listitem');
  expect(first).toHaveTextContent('Open Example App');
  expect(within(first).getByText('Example App').tagName).toBe('B');
  expect(within(first).getByText('1').closest('[aria-hidden]')).toHaveAttribute('aria-hidden', 'true');
  expect(second).toHaveTextContent('Sign in');
  expect(within(second).getByText('2').closest('[aria-hidden]')).toHaveAttribute('aria-hidden', 'true');
});

it('renders an empty list when there are no steps', () => {
  render(<MobileAppStepList steps={[]} />);
  expect(screen.getByRole('list')).toBeEmptyDOMElement();
});
