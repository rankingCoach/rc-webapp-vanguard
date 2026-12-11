import { TutorialStep } from '@common/Tutorial/TutorialStep/TutorialStep';
import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';
import { Tutorial } from './Tutorial';

const steps = [
  {
    name: 'step1',
    component: <TutorialStep title={'Title1'} description={'description2'} />,
    footerOptions: {
      positive: {
        text: 'Next',
        cta: () => {
          // function to be executed when positive CTA is clicked
        },
      },
      negative: {
        text: 'Skip',
        cta: () => {
          // function to be executed when negative CTA is clicked
        },
      },
    },
  },
  {
    name: 'step2',
    component: <TutorialStep title={'Title2'} description={'description2'} />,
    footerOptions: {
      positive: {
        text: 'Finish',
        cta: () => {
          // function to be executed when positive CTA is clicked
        },
      },
      negative: {
        text: 'Back',
        cta: () => {
          // function to be executed when negative CTA is clicked
        },
      },
    },
  },
];

describe('Tutorial component tests', () => {
  test('should render', async () => {
    render(<Tutorial close={() => {}} steps={steps} />);
  });
});
