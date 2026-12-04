import { useFormConfig } from '@custom-hooks/useFormConfig';
import { ReduxGenerator, withInitialState } from '@helpers/redux-common';
import { configureStore, createSlice, type EnhancedStore } from '@reduxjs/toolkit';
import { type RenderOptions, render as rtlRender } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Form } from '@vanguard/Form/Form';
import { Input } from '@vanguard/Input/Input';
import { ModalStepper } from '@vanguard/Modal/ModalStepper/ModalStepper';
import React from 'react';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';
import { VanguardStoreProvider } from '../VanguardStoreProvider/VanguardStoreProvider';

/**
 * Redux removal (Option A): the rc-webapp form shapes (_FormRcWebappShapes: value write, array write via arrayPosition,
 * errors from state via errorMatching, resetForm) with a REAL Redux store handed to Vanguard only through the
 * structural contract (VanguardStoreProvider), and NO react-redux Provider in the tree. Same cases, same assertions:
 * the shapes spec runs here with a render that mounts only VanguardStoreProvider. A react-redux hook left in the form
 * path would throw ("could not find react-redux context value").
 */
vi.mock('../../../test-utils/test-utils', () => ({
  render: (ui: React.ReactElement, options?: RenderOptions & { customStore?: EnhancedStore }) => {
    const { customStore, ...rest } = options ?? {};
    return rtlRender(<VanguardStoreProvider store={customStore ?? null}>{ui}</VanguardStoreProvider>, rest);
  },
}));

await import('./_FormRcWebappShapes.spec');

/**
 * Primary path (watchdog 2026-11-29: rc-webapp mounts react-redux Providers in 21 non-test files and 142 spec/story
 * files, nested in PersistGates): the dispatch is CARRIED BY THE CONFIG. The consumer's own hook (rc-webapp
 * useFormConfig) puts the dispatch of the nearest Provider on every element; Vanguard's useFormConfig takes `dispatch`
 * and `state` from the consumer's hooks; ModalStepper takes `dispatch`. NO VanguardStoreProvider anywhere; two nested
 * real stores: the inner one receives the write, the outer one does not.
 */
type Named = { name: string; step: string };
const makeNamed = () => {
  const initialState = withInitialState<Named>({ name: '', step: '' });
  const G = new ReduxGenerator<typeof initialState>();
  const slice = createSlice({ name: 'named', initialState, reducers: { ...G.genAll(initialState) } });
  return { store: configureStore({ reducer: slice.reducer }), actions: slice.actions };
};
const selectNamed = (s: Named) => s;

const nested = (outer: EnhancedStore, inner: EnhancedStore, ui: React.ReactElement) =>
  rtlRender(
    <Provider store={outer}>
      <Provider store={inner}>{ui}</Provider>
    </Provider>,
  );

type Actions = ReturnType<typeof makeNamed>['actions'];

const ConfigDispatchFixture = ({ actions }: { actions: Actions }) => {
  const api = useFormConfig<Named>({
    slice: actions,
    reducer: selectNamed as never,
    dispatch: useDispatch(),
    state: useSelector(selectNamed),
    inputs: { name: {} },
  });
  return (
    <Form config={api.formConfig}>
      <Input label={'Name'} formconfig={api.formConfig.name} />
    </Form>
  );
};

const ElementDispatchFixture = ({ actions }: { actions: Actions }) => {
  const dispatch = useDispatch();
  const api = useFormConfig<Named>({
    slice: actions,
    reducer: selectNamed as never,
    state: useSelector(selectNamed),
    inputs: { name: {} },
  });
  return (
    <Form config={api.formConfig}>
      <Input label={'Name'} formconfig={{ ...api.formConfig.name, dispatch } as never} />
    </Form>
  );
};

const StepperFixture = ({ actions }: { actions: Actions }) => (
  <ModalStepper
    steps={[{ name: 'first', component: <ComponentContainer>{'First'}</ComponentContainer> }]}
    activeStep={0}
    slice={actions as never}
    dispatch={useDispatch()}
  />
);

describe('dispatch carried by the config (no VanguardStoreProvider, nested stores)', () => {
  it('Vanguard useFormConfig with the consumer `dispatch` and `state` writes to the nearest store only', async () => {
    const outer = makeNamed();
    const inner = makeNamed();
    const { container } = nested(outer.store, inner.store, <ConfigDispatchFixture actions={inner.actions} />);
    // The text field's wrapper also carries role="textbox" (pinned quirk); type into the native input.
    const field = container.querySelector('input') as HTMLInputElement;
    await userEvent.setup().type(field, 'Ann');
    expect(inner.store.getState().name).toBe('Ann');
    expect(outer.store.getState().name).toBe('');
    expect(field.value).toBe('Ann');
  });

  it('an element carrying `dispatch` (the rc-webapp hook shape) writes to the nearest store only', async () => {
    const outer = makeNamed();
    const inner = makeNamed();
    const { container } = nested(outer.store, inner.store, <ElementDispatchFixture actions={inner.actions} />);
    await userEvent.setup().type(container.querySelector('input') as HTMLInputElement, 'Ann');
    expect(inner.store.getState().name).toBe('Ann');
    expect(outer.store.getState().name).toBe('');
  });

  it('ModalStepper `dispatch` sends slice.setStep to the nearest store only', () => {
    const outer = makeNamed();
    const inner = makeNamed();
    nested(outer.store, inner.store, <StepperFixture actions={inner.actions} />);
    expect(inner.store.getState().step).toBe('first');
    expect(outer.store.getState().step).toBe('');
  });
});
