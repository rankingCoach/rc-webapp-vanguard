import { render } from '@test-utils/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { SplitDialogFooter } from './SplitDialogFooter/SplitDialogFooter';
import { SplitDialogFrame } from './SplitDialogFrame/SplitDialogFrame';
import { SplitDialogPreview } from './SplitDialogPreview/SplitDialogPreview';
import { SplitDialogQuestion } from './SplitDialogQuestion/SplitDialogQuestion';
import { SplitDialogStepHeading } from './SplitDialogStepHeading/SplitDialogStepHeading';

const STEPS = [
  { key: 'objective', label: 'Objective' },
  { key: 'action', label: 'Action' },
];

describe('SplitDialog', () => {
  it('slots the frame, its head, steps and phone segment', () => {
    const { container } = render(
      <SplitDialogFrame
        testId="dialog"
        steps={STEPS}
        activeStep="action"
        onClose={vi.fn()}
        phonePreview={{ content: <span>Preview</span>, formLabel: 'Message', previewLabel: 'Preview' }}
      >
        <span>Body</span>
      </SplitDialogFrame>,
    );
    for (const slot of ['split-dialog', 'split-dialog-head', 'split-dialog-steps', 'split-dialog-segment']) {
      expect(container.querySelector(`[data-slot="${slot}"]`)).not.toBeNull();
    }
  });

  it('slots the footer, preview, question and step heading', () => {
    const { container } = render(
      <>
        <SplitDialogFooter end={<span>Next</span>} />
        <SplitDialogPreview>
          <span>Mock</span>
        </SplitDialogPreview>
        <SplitDialogQuestion heading="Goal">
          <span>Input</span>
        </SplitDialogQuestion>
        <SplitDialogStepHeading title="Action" />
      </>,
    );
    for (const slot of [
      'split-dialog-footer',
      'split-dialog-preview',
      'split-dialog-question',
      'split-dialog-step-heading',
    ]) {
      expect(container.querySelector(`[data-slot="${slot}"]`)).not.toBeNull();
    }
  });
});
