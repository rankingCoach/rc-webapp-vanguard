import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { AutomatedRepliesTutorial } from './AutomatedRepliesTutorial';

test('renders the original three tutorial steps before the animations load', () => {
  render(<AutomatedRepliesTutorial />);
  expect(screen.getAllByRole('img')).toHaveLength(3);
  expect(screen.getByText('Automated review management')).toBeInTheDocument();
  expect(screen.getByText('Quick & easy setup')).toBeInTheDocument();
  expect(screen.getByText('Adaptive AI Assistant')).toBeInTheDocument();
});

test('places each loaded animation in the corresponding card', () => {
  render(
    <AutomatedRepliesTutorial
      theme="cards"
      animationSources={{ accelerate: '/fast.gif', customise: '/style.gif', context: '/context.gif' }}
    />,
  );
  expect(screen.getByRole('img', { name: 'AI Auto-Reply Respond quickly' })).toHaveAttribute('src', '/fast.gif');
  expect(screen.getByRole('img', { name: 'Quick & easy Customise your AI' })).toHaveAttribute('src', '/style.gif');
  expect(screen.getByRole('img', { name: 'Adapts to context Your AI Assistant gets it' })).toHaveAttribute(
    'src',
    '/context.gif',
  );
});
