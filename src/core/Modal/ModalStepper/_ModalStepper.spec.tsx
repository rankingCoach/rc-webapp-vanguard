import { ReduxGenerator } from '@helpers/redux-common';
import { combineReducers, configureStore, createAction, createSlice } from '@reduxjs/toolkit';
import { act, appScreen, fireEvent, render } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { ModalStepper, Step } from '@vanguard/Modal/ModalStepper/ModalStepper';
import React, { StrictMode, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { afterEach, describe, expect, test, vi } from 'vitest';

type StepperState = { step: string; stepStatus: 'clean' | 'dirty' };
const initialState: StepperState = { step: 'step1', stepStatus: 'clean' };
const G = new ReduxGenerator<StepperState>();
const stepperSlice = createSlice({ name: 'stepper', initialState, reducers: { ...G.genAll(initialState) } });
const rootReducer = combineReducers({ stepper: stepperSlice.reducer });
type RootState = ReturnType<typeof rootReducer>;
const { setStep } = stepperSlice.actions;

const createStore = (step = initialState.step) =>
  configureStore({ reducer: rootReducer, preloadedState: { stepper: { ...initialState, step } } });

const MAX_SET_STEPS = 20;

// throws past MAX_SET_STEPS so a step ping-pong fails instead of looping forever inside act
const spySetStep = (store: ReturnType<typeof createStore>) => {
  const setSteps: string[] = [];
  const original = store.dispatch;
  vi.spyOn(store, 'dispatch').mockImplementation(((action: { type: string; payload: string }) => {
    if (action.type === setStep.type) {
      setSteps.push(action.payload);
      if (setSteps.length > MAX_SET_STEPS) {
        throw new Error(`setStep dispatched ${setSteps.length} times: ${setSteps.join(' -> ')}`);
      }
    }
    return original(action);
  }) as typeof store.dispatch);
  return setSteps;
};

// the steps the slice went through: repeated writes of the same step change nothing and are dropped
const stepsWritten = (setSteps: string[]) => setSteps.filter((step, i) => step !== setSteps[i - 1]);

const buildSteps = (): Step[] => [
  { name: 'step1', component: <div>Step1</div> },
  { name: 'step2', component: <div>Step2</div> },
  { name: 'step3', component: <div>Step3</div> },
];

const SliceStepper = () => {
  const { step } = useSelector((state: RootState) => state.stepper);
  return <ModalStepper slice={stepperSlice.actions} activeStep={step} steps={buildSteps()} />;
};

// the host re-renders twice before its setStep: the render pattern that made the stepper bounce
const RequestThenSetStepStepper = () => {
  const { step } = useSelector((state: RootState) => state.stepper);
  const dispatch = useDispatch();
  const [phase, setPhase] = useState<'idle' | 'loading' | 'saved'>('idle');
  useEffect(() => {
    if (phase === 'loading') setPhase('saved');
    if (phase === 'saved') dispatch(setStep('step2'));
  }, [phase, dispatch]);
  const steps: Step[] = [
    {
      name: 'step1',
      component: <div>Step1</div>,
      footerOptions: { positive: { text: 'Continue', cta: () => setPhase('loading') } },
    },
    { name: 'step2', component: <div>Step2</div> },
    { name: 'step3', component: <div>Step3</div> },
  ];
  return <ModalStepper slice={stepperSlice.actions} activeStep={step} steps={steps} />;
};

const RedirectStepper = ({ from, to, steps }: { from: string; to: string; steps?: Step[] }) => {
  const { step } = useSelector((state: RootState) => state.stepper);
  const dispatch = useDispatch();
  useEffect(() => {
    if (step === from) dispatch(setStep(to));
  }, [step, from, to, dispatch]);
  return <ModalStepper slice={stepperSlice.actions} activeStep={step} steps={steps ?? buildSteps()} />;
};

const SaveOnlyStepper = () => {
  const { step } = useSelector((state: RootState) => state.stepper);
  const steps: Step[] = [
    { name: 'step1', component: <div>Step1</div>, footerOptions: { positive: { text: 'Save', cta: () => {} } } },
    { name: 'step2', component: <div>Step2</div> },
    { name: 'step3', component: <div>Step3</div> },
  ];
  return <ModalStepper slice={stepperSlice.actions} activeStep={step} steps={steps} />;
};

const HiddenStepStepper = () => {
  const { step } = useSelector((state: RootState) => state.stepper);
  const steps: Step[] = [
    { name: 'step1', component: <div>Step1</div> },
    { name: 'loading', component: <div>Loading</div>, isHidden: true },
    { name: 'step2', component: <div>Step2</div> },
  ];
  return <ModalStepper slice={stepperSlice.actions} activeStep={step} steps={steps} />;
};

// step objects kept across renders, new array each render; useStepper mutates them, so each test builds its own
const StableStepsStepper = ({ stableSteps }: { stableSteps: Step[] }) => {
  const { step } = useSelector((state: RootState) => state.stepper);
  return <ModalStepper slice={stepperSlice.actions} activeStep={step} steps={[...stableSteps]} />;
};

const BottomStepper = () => {
  const { step } = useSelector((state: RootState) => state.stepper);
  return <ModalStepper slice={stepperSlice.actions} activeStep={step} steps={buildSteps()} variant={'bottom'} />;
};

const LocalActiveStepStepper = ({ target, steps }: { target: string; steps?: Step[] }) => {
  const [activeStep, setActiveStep] = useState('step1');
  return (
    <>
      <button type={'button'} onClick={() => setActiveStep(target)}>
        Show {target}
      </button>
      <ModalStepper slice={stepperSlice.actions} activeStep={activeStep} steps={steps ?? buildSteps()} />
    </>
  );
};

const ResetOnMountStepper = ({ stableSteps }: { stableSteps: Step[] }) => {
  const { step } = useSelector((state: RootState) => state.stepper);
  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(setStep(''));
  }, [dispatch]);
  return <ModalStepper slice={stepperSlice.actions} activeStep={step} steps={[...stableSteps]} />;
};

const NumberActiveStepStepper = ({ stableSteps }: { stableSteps: Step[] }) => {
  const [activeStep, setActiveStep] = useState(1);
  return (
    <>
      <button type={'button'} onClick={() => setActiveStep(2)}>
        Show 2
      </button>
      <ModalStepper slice={stepperSlice.actions} activeStep={activeStep} steps={[...stableSteps]} />
    </>
  );
};

const NoActiveStepStepper = () => {
  useSelector((state: RootState) => state.stepper.step);
  return <ModalStepper slice={stepperSlice.actions} steps={buildSteps()} />;
};

const RebuiltSliceStepper = ({ steps }: { steps: Step[] }) => {
  const [, setTick] = useState(0);
  const slice = { ...stepperSlice.actions, setStep: createAction<string>(setStep.type) };
  return (
    <>
      <button type={'button'} onClick={() => setTick((t) => t + 1)}>
        Rerender
      </button>
      <ModalStepper slice={slice} steps={steps} />
    </>
  );
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ModalStepper with a slice: no step ping-pong', () => {
  test('a CTA that sets the next step does not bounce back to the previous step', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    render(<RequestThenSetStepStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await userEvent.setup().click(appScreen.getByRole('button', { name: 'Continue' }));

    await appScreen.findByText('Step2');
    expect(appScreen.queryByText('Step1')).toBeNull();
    expect(store.getState().stepper.step).toBe('step2');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'step2']);
  });

  test('a host that chains a second setStep lands on the last step', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    render(<RedirectStepper from={'step2'} to={'step3'} />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      store.dispatch(setStep('step2'));
    });

    await appScreen.findByText('Step3');
    expect(store.getState().stepper.step).toBe('step3');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'step2', 'step3']);
  });

  test('a host that chains a second setStep with steps kept across renders lands on the last step', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    render(<RedirectStepper from={'step2'} to={'step3'} steps={buildSteps()} />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      store.dispatch(setStep('step2'));
    });

    await appScreen.findByText('Step3');
    expect(store.getState().stepper.step).toBe('step3');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'step2', 'step3']);
  });

  test('a host that sends the slice straight back keeps the step it asked for', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    render(<RedirectStepper from={'step2'} to={'step1'} />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      store.dispatch(setStep('step2'));
    });

    await appScreen.findByText('Step1');
    expect(appScreen.queryByText('Step2')).toBeNull();
    expect(store.getState().stepper.step).toBe('step1');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'step2', 'step1']);
  });

  test('next and a setStep from outside in the same tick settle on the outside step', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      fireEvent.click(appScreen.getByRole('button', { name: 'Next' }));
      store.dispatch(setStep('step3'));
    });

    await appScreen.findByText('Step3');
    expect(store.getState().stepper.step).toBe('step3');
    expect(stepsWritten(setSteps).at(-1)).toBe('step3');
  });

  test('a footer button that does not navigate, then setStep from outside, settles on the outside step', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    render(<SaveOnlyStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await userEvent.setup().click(appScreen.getByRole('button', { name: 'Save' }));
    await act(async () => {
      store.dispatch(setStep('step2'));
    });

    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'step2']);
  });
});

describe('ModalStepper with a slice: syncing the visible step', () => {
  test('setStep from outside moves the stepper', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      store.dispatch(setStep('step2'));
    });

    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'step2']);
  });

  test('a hidden step set from outside is shown and left', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    render(<HiddenStepStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      store.dispatch(setStep('loading'));
    });
    await appScreen.findByText('Loading');
    expect(store.getState().stepper.step).toBe('loading');

    await act(async () => {
      store.dispatch(setStep('step2'));
    });
    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'loading', 'step2']);
  });

  test('next and back write the visible step to the slice', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    const user = userEvent.setup();
    render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');

    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await appScreen.findByText('Step3');
    expect(store.getState().stepper.step).toBe('step3');

    await user.click(appScreen.getByRole('button', { name: 'Back' }));
    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'step2', 'step3', 'step2']);
  });

  test('next and back write the visible step in StrictMode', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    const user = userEvent.setup();
    render(
      <StrictMode>
        <SliceStepper />
      </StrictMode>,
      undefined,
      store,
    );
    await appScreen.findByText('Step1');

    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await appScreen.findByText('Step2');
    await user.click(appScreen.getByRole('button', { name: 'Back' }));
    await appScreen.findByText('Step1');
    expect(store.getState().stepper.step).toBe('step1');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'step2', 'step1']);
  });

  test('next and back write the visible step with step objects kept across renders', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    const user = userEvent.setup();
    render(<StableStepsStepper stableSteps={buildSteps()} />, undefined, store);
    await appScreen.findByText('Step1');

    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');

    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await appScreen.findByText('Step3');
    await user.click(appScreen.getByRole('button', { name: 'Back' }));
    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');
    expect(stepsWritten(setSteps)).toEqual(['step1', 'step2', 'step3', 'step2']);
  });

  test('next and back write the visible step in the bottom variant', async () => {
    const store = createStore();
    const user = userEvent.setup();
    render(<BottomStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');

    await user.click(appScreen.getByRole('button', { name: 'Back' }));
    await appScreen.findByText('Step1');
    expect(store.getState().stepper.step).toBe('step1');
  });

  test('an empty slice step is filled with the first step on mount', async () => {
    const store = createStore('');
    const setSteps = spySetStep(store);
    render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step1');

    expect(store.getState().stepper.step).toBe('step1');
    expect(stepsWritten(setSteps)).toEqual(['step1']);
  });

  test('a slice reset to an empty step follows the stepper back to its first step with rebuilt steps', async () => {
    const store = createStore();
    render(<SliceStepper />, undefined, store);
    await act(async () => {
      store.dispatch(setStep('step3'));
    });
    await appScreen.findByText('Step3');

    await act(async () => {
      store.dispatch(setStep(''));
    });

    await appScreen.findByText('Step1');
    expect(store.getState().stepper.step).toBe('step1');
  });

  test('a slice reset to an empty step on the first step is filled again', async () => {
    const store = createStore();
    render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      store.dispatch(setStep(''));
    });

    await appScreen.findByText('Step1');
    expect(store.getState().stepper.step).toBe('step1');
  });

  test('a remounted stepper starts on the slice step and keeps syncing', async () => {
    const store = createStore();
    const user = userEvent.setup();
    const first = render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step1');
    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await appScreen.findByText('Step3');
    first.unmount();

    const setSteps = spySetStep(store);
    render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step3');
    expect(appScreen.queryByText('Step1')).toBeNull();

    await user.click(appScreen.getByRole('button', { name: 'Back' }));
    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');
    expect(stepsWritten(setSteps)).toEqual(['step3', 'step2']);
  });

  test('a slice with activeStep from local state follows the visible step', async () => {
    const store = createStore('step3');
    const user = userEvent.setup();
    render(<LocalActiveStepStepper target={'step3'} />, undefined, store);
    await appScreen.findByText('Step1');
    expect(store.getState().stepper.step).toBe('step1');

    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');

    await user.click(appScreen.getByRole('button', { name: 'Show step3' }));
    await appScreen.findByText('Step3');
    expect(store.getState().stepper.step).toBe('step3');
  });

  test('next and a local activeStep change in the same batch write the step the stepper lands on', async () => {
    const store = createStore();
    render(<LocalActiveStepStepper target={'step2'} steps={buildSteps()} />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      fireEvent.click(appScreen.getByRole('button', { name: 'Next' }));
      fireEvent.click(appScreen.getByRole('button', { name: 'Show step2' }));
    });

    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');
  });

  test('a slice reset to an empty step on mount is filled with the first step', async () => {
    const store = createStore('step3');
    render(<ResetOnMountStepper stableSteps={buildSteps()} />, undefined, store);

    await appScreen.findByText('Step1');
    expect(store.getState().stepper.step).toBe('step1');
  });

  test('next and a numeric activeStep change in the same batch write the step the stepper lands on', async () => {
    const store = createStore();
    render(<NumberActiveStepStepper stableSteps={buildSteps()} />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      fireEvent.click(appScreen.getByRole('button', { name: 'Next' }));
      fireEvent.click(appScreen.getByRole('button', { name: 'Show 2' }));
    });

    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');
  });

  test('a slice without activeStep is written back to the visible step after an outside setStep', async () => {
    const store = createStore('');
    render(<NoActiveStepStepper />, undefined, store);
    await appScreen.findByText('Step1');
    expect(store.getState().stepper.step).toBe('step1');

    await act(async () => {
      store.dispatch(setStep('step3'));
    });

    expect(await appScreen.findByText('Step1')).toBeTruthy();
    expect(store.getState().stepper.step).toBe('step1');
  });

  test('a slice rebuilt on every render without activeStep is written once per step', async () => {
    const store = createStore('');
    const setSteps = spySetStep(store);
    const user = userEvent.setup();
    render(<RebuiltSliceStepper steps={buildSteps()} />, undefined, store);
    await appScreen.findByText('Step1');

    for (let i = 0; i < 3; i++) {
      await user.click(appScreen.getByRole('button', { name: 'Rerender' }));
    }
    await user.click(appScreen.getByRole('button', { name: 'Next' }));
    await appScreen.findByText('Step2');

    expect(store.getState().stepper.step).toBe('step2');
    expect(setSteps).toEqual(['step1', 'step2']);
  });
});
