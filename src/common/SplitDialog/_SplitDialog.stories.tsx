import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Input } from '@vanguard/Input/Input';
import { ModalService, ModalSplitView, ModalStepper, type Step } from '@vanguard/Modal';
import { Modal } from '@vanguard/Modal/Modal';
import { Switch } from '@vanguard/Switch/Switch';
import { Text } from '@vanguard/Text/Text';
import { useEffect, useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { SplitDialogFooter } from './SplitDialogFooter/SplitDialogFooter';
import { SplitDialogFrame } from './SplitDialogFrame/SplitDialogFrame';
import { SplitDialogPreview } from './SplitDialogPreview/SplitDialogPreview';
import { SplitDialogQuestion } from './SplitDialogQuestion/SplitDialogQuestion';
import { SplitDialogStepHeading } from './SplitDialogStepHeading/SplitDialogStepHeading';

// Vanguard's Storybook has no rcDesignLanguage toolbar yet: the story sets the body attribute itself.
const withDesignLanguageAttribute = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/SplitDialog/SplitDialogFrame',
    component: SplitDialogFrame,
    opts: { fullScreen: true },
    extra: {
      ...disableControls(['']),
    },
  }),
};

type Story = StoryObj<typeof SplitDialogFrame>;

const STEPS = [
  { key: 'objective', label: 'Objective' },
  { key: 'action', label: 'Action' },
  { key: 'audience', label: 'Audience' },
  { key: 'budget', label: 'Budget' },
  { key: 'summary', label: 'Summary' },
];

/** A post mock as a preview pane shows it (the flows keep their channel's own look). */
const PreviewMock = (props: { channel: string }) => {
  const { channel } = props;
  return (
    <div
      style={{
        width: 'min(380px, 100%)',
        padding: 16,
        borderRadius: 12,
        background: '#ffffff',
        boxShadow: '0 4px 12px rgba(var(--fn-shadow-rgb), 0.05)',
      }}
    >
      <Text translate={false}>{`${channel} · RoboSchool`}</Text>
      <div style={{ height: 200, marginTop: 12, borderRadius: 8, background: 'var(--fn-bg-var)' }} />
    </div>
  );
};

/** The preview pane of the action step: the overline and the Facebook · Instagram segment (P31). */
const ActionPreview = () => {
  const [channel, setChannel] = useState('facebook');
  return (
    <SplitDialogPreview
      testId={'story-split-dialog-preview'}
      segment={{
        value: channel,
        onChange: setChannel,
        testIdPrefix: 'story-split-dialog-preview-channel',
        options: [
          { value: 'facebook', label: 'Facebook', translate: false },
          { value: 'instagram', label: 'Instagram', translate: false },
        ],
      }}
    >
      <PreviewMock channel={channel === 'facebook' ? 'Facebook' : 'Instagram'} />
    </SplitDialogPreview>
  );
};

/** The action step's form: the step title, two questions with outer-labelled fields and the placement switches. */
const ActionForm = () => (
  <div>
    <SplitDialogStepHeading title={'Action and placement'} />
    <SplitDialogQuestion
      heading={'What is the main goal of your boost?'}
      description={'Choose the result you want for your boost.'}
    >
      <Input testId={'story-split-dialog-goal'} labelType={'outer'} label={'Main goal'} value={'Post engagement'} />
    </SplitDialogQuestion>
    <SplitDialogQuestion heading={'Which call-to-action button should your boost have?'}>
      <Input
        testId={'story-split-dialog-url'}
        labelType={'outer'}
        label={'Website URL'}
        value={'roboschool.ro/camps'}
      />
    </SplitDialogQuestion>
    <SplitDialogQuestion heading={'Where should your ad appear?'}>
      <Switch checked={true} disabled={true} testId={'story-split-dialog-facebook'}>
        {'Facebook'}
      </Switch>
      <Switch checked={true} testId={'story-split-dialog-instagram'}>
        {'Instagram'}
      </Switch>
    </SplitDialogQuestion>
  </div>
);

interface StepFlowProps {
  close: () => void;
  phonePreview?: boolean;
}

/**
 * A flow as the boost flow and the Google Ads setup write it: Vanguard's Modal, ModalSplitView and ModalStepper, with
 * the frame around them while the design language is on and the switch-off markup otherwise.
 */
const StepFlow = (props: StepFlowProps) => {
  const { close, phonePreview = false } = props;
  const designLanguage = useHasDesignLanguageAttribute();
  const [activeStep, setActiveStep] = useState('action');
  const index = STEPS.findIndex((step) => step.key === activeStep);
  const goTo = (offset: number) => setActiveStep(STEPS[Math.min(Math.max(index + offset, 0), STEPS.length - 1)].key);

  const steps: Step[] = STEPS.map((step) => ({
    name: step.key,
    component: step.key === 'action' ? <ActionForm /> : <SplitDialogStepHeading title={step.label} />,
    isContracted: true,
    sideComponent: <ActionPreview />,
    footerOptions: {
      positive: { text: 'Next', icon: IconNames.arrowRight, cta: () => goTo(1) },
      negative: { text: 'Back', icon: IconNames.arrowLeft, cta: () => goTo(-1), hidden: index === 0 },
    },
  }));
  const active = steps[index];

  const splitView = (
    <ModalSplitView
      autoCloseWidth={850}
      isContracted={active.isContracted ?? false}
      elements={[
        {
          fullWidth: '100%',
          contractedWidth: '40%',
          component: (
            <ModalStepper
              padding={24}
              activeStep={activeStep}
              steps={steps}
              stepperStepsPosition={'left'}
              hidePagination={designLanguage}
            />
          ),
        },
        { fullWidth: '60%', component: active.sideComponent },
      ]}
    />
  );

  if (!designLanguage) {
    return <Modal fullscreen={true}>{splitView}</Modal>;
  }
  return (
    <Modal fullscreen={true} onClose={close} showCloseButton={false} closeOnOutsideClick={false}>
      <SplitDialogFrame
        testId={'story-split-dialog'}
        steps={STEPS}
        activeStep={activeStep}
        accessibleName={'Create a new boost'}
        onClose={close}
        phonePreview={
          phonePreview ? { content: <ActionPreview />, formLabel: 'Message', previewLabel: 'Preview' } : undefined
        }
      >
        {splitView}
      </SplitDialogFrame>
    </Modal>
  );
};

/** A flow without steps as the event and post setup: the title in the head row and the flow's own footer. */
const TitleFlow = (props: { close: () => void }) => {
  const { close } = props;
  return (
    <Modal fullscreen={true} onClose={close} showCloseButton={false} closeOnOutsideClick={false}>
      <SplitDialogFrame testId={'story-split-dialog'} title={'Add event'} onClose={close}>
        <ModalSplitView
          autoCloseWidth={850}
          isContracted={true}
          elements={[
            {
              fullWidth: '100%',
              contractedWidth: '40%',
              component: (
                <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <div style={{ flex: 1, overflowY: 'auto', padding: '8px 40px 24px' }}>
                    <SplitDialogQuestion heading={'Event name'}>
                      <Input
                        testId={'story-split-dialog-title'}
                        labelType={'outer'}
                        label={'Name'}
                        value={'Open day'}
                      />
                    </SplitDialogQuestion>
                  </div>
                  <SplitDialogFooter
                    testId={'story-split-dialog-footer'}
                    start={
                      <Button type={ButtonTypes.muted} size={ButtonSizes.large} onClick={close}>
                        Cancel
                      </Button>
                    }
                    end={
                      <>
                        <Button type={ButtonTypes.muted} size={ButtonSizes.large}>
                          Save draft
                        </Button>
                        <Button type={ButtonTypes.primary} size={ButtonSizes.large}>
                          Publish
                        </Button>
                      </>
                    }
                  />
                </div>
              ),
            },
            {
              fullWidth: '60%',
              component: (
                <SplitDialogPreview>
                  <PreviewMock channel={'Google'} />
                </SplitDialogPreview>
              ),
            },
          ]}
        />
      </SplitDialogFrame>
    </Modal>
  );
};

/** Opens the flow on mount, as `ModalService.openSlide` does in the app (the story runner closes dialogs before each). */
const OpenOnMount = (props: { variant: 'steps' | 'title'; phonePreview?: boolean }) => {
  const { variant, phonePreview } = props;
  useEffect(() => {
    let id = '';
    const close = () => {
      ModalService.closeEv(id);
    };
    id = ModalService.openSlide(
      variant === 'steps' ? <StepFlow close={close} phonePreview={phonePreview} /> : <TitleFlow close={close} />,
    );
    return close;
  }, [variant, phonePreview]);
  return <div style={{ minHeight: '100vh' }} />;
};

const frameIsReady = async () =>
  waitFor(
    () => {
      const element = document.querySelector<HTMLElement>('[data-testid="story-split-dialog"]');
      expect(element).not.toBeNull();
      return element as HTMLElement;
    },
    { timeout: 8000 },
  );

/** Design language: the steps in the head row, the form with its footer, the preview tile with the segment (P31). */
export const DesignLanguageSteps: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <OpenOnMount variant={'steps'} />,
  play: async () => {
    const frame = await frameIsReady();
    const current = within(frame).getByTestId('story-split-dialog-step-action');
    await expect(current.getAttribute('aria-current')).toBe('step');
    await expect(within(frame).getByTestId('story-split-dialog-close')).toBeVisible();
    await expect(frame.closest('.rc-modal')?.getAttribute('aria-label')).toBe('Create a new boost');
    const label = within(frame).getByText('Main goal', { selector: '[data-slot="text-field-label"]' });
    // Exercise the data-slot contract independently of the current compatibility class.
    const hadLegacyClass = label.classList.contains('MuiInputLabel-root');
    label.classList.remove('MuiInputLabel-root');
    try {
      await expect(label).toHaveStyle({ paddingLeft: '0px', fontSize: '13px', lineHeight: '18px', fontWeight: '600' });
    } finally {
      if (hadLegacyClass) label.classList.add('MuiInputLabel-root');
    }
  },
};

/** Design language, a flow without steps: the title in the head row, the flow's own footer (P24). */
export const DesignLanguageTitle: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <OpenOnMount variant={'title'} />,
  play: async () => {
    const frame = await frameIsReady();
    const heading = within(frame).getByRole('heading', { level: 2 });
    await expect(frame.closest('.rc-modal')?.getAttribute('aria-labelledby')).toBe(heading.id);
    await waitFor(() => expect(within(frame).getByTestId('story-split-dialog-footer')).toBeVisible());
  },
};

/** Design language with the opt-in phone switch between the form and the preview (shown below 768 px only). */
export const DesignLanguagePhonePreview: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <OpenOnMount variant={'steps'} phonePreview={true} />,
  play: async () => {
    const frame = await frameIsReady();
    await expect(within(frame).getByTestId('story-split-dialog-view-form').getAttribute('aria-pressed')).toBe('true');
  },
};

/** Switch off: the same flow without the frame, as callers render it today (Vanguard's dots and footer). */
export const SwitchOff: Story = {
  render: () => <OpenOnMount variant={'steps'} />,
  play: async () => {
    await waitFor(() => expect(document.querySelector('.SplitView-left-component')).not.toBeNull(), {
      timeout: 8000,
    });
    await expect(document.querySelector('[data-testid="story-split-dialog"]')).toBeNull();
  },
};
