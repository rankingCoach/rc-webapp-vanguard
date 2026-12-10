import { ReduxGenerator } from '@helpers/redux-common';
import { combineReducers, configureStore, createSlice } from '@reduxjs/toolkit';
import { act, appScreen, cleanup, render } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { ModalStepper, Step } from '@vanguard/Modal/ModalStepper/ModalStepper';
import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { afterEach, describe, expect, test, vi } from 'vitest';

type StepperState = { step: string; stepStatus: 'clean' | 'dirty' };
const initialState: StepperState = { step: 'step1', stepStatus: 'clean' };
const G = new ReduxGenerator<StepperState>();
const stepperSlice = createSlice({ name: 'stepper', initialState, reducers: { ...G.genAll(initialState) } });
const rootReducer = combineReducers({ stepper: stepperSlice.reducer });
type RootState = ReturnType<typeof rootReducer>;
const { setStep } = stepperSlice.actions;

const createStore = () => configureStore({ reducer: rootReducer });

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

// rc-webapp consumer pattern: slice + activeStep from that slice + steps rebuilt on every render.
const SliceStepper = () => {
  const { step } = useSelector((state: RootState) => state.stepper);
  const steps: Step[] = [
    { name: 'step1', component: <div>Step1</div> },
    { name: 'step2', component: <div>Step2</div> },
    { name: 'step3', component: <div>Step3</div> },
  ];
  return <ModalStepper slice={stepperSlice.actions} activeStep={step} steps={steps} />;
};

// Continue works like useGoToStepAfterRequest: the host re-renders (loading, saved) and then dispatches setStep.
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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ModalStepper with a slice', () => {
  test('a CTA that sets the next step does not bounce back to the previous step (BUF-4331)', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    const errors = vi.spyOn(console, 'error');
    render(<RequestThenSetStepStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await userEvent.setup().click(appScreen.getByRole('button', { name: 'Continue' }));

    await appScreen.findByText('Step2');
    expect(appScreen.queryByText('Step1')).toBeNull();
    expect(store.getState().stepper.step).toBe('step2');
    expect(setSteps.slice(setSteps.indexOf('step2'))).not.toContain('step1');
    expect(setSteps.length).toBeLessThanOrEqual(3);
    expect(errors.mock.calls.flat().join(' ')).not.toContain('Maximum update depth');
  });

  test('setStep from outside moves the stepper and is not dispatched back more than once', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step1');

    await act(async () => {
      store.dispatch(setStep('step2'));
    });

    await appScreen.findByText('Step2');
    expect(store.getState().stepper.step).toBe('step2');
    expect(setSteps).toEqual(['step1', 'step2', 'step2']);
  });

  test('next and back sync every step change to the slice once', async () => {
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
    expect(setSteps).toEqual(['step1', 'step2', 'step3', 'step2']);
  });

  test('a remounted stepper dispatches its active step again', async () => {
    const store = createStore();
    const setSteps = spySetStep(store);
    const first = render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step1');
    first.unmount();

    const second = render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step1');
    expect(setSteps).toEqual(['step1', 'step1']);

    await act(async () => {
      store.dispatch(setStep('step3'));
    });
    await appScreen.findByText('Step3');
    second.unmount();

    render(<SliceStepper />, undefined, store);
    await appScreen.findByText('Step3');
    expect(setSteps).toEqual(['step1', 'step1', 'step3', 'step3', 'step3']);
  });
});
