import { useFormConfig } from '@custom-hooks/useFormConfig';
import { ReduxGenerator, withInitialState } from '@helpers/redux-common';
import { configureStore, createSlice } from '@reduxjs/toolkit';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Form } from '@vanguard/Form/Form';
import { Input } from '@vanguard/Input/Input';
import { VanguardStoreProvider } from '@vanguard/VanguardStoreProvider/VanguardStoreProvider';
import React, { Profiler } from 'react';
import { describe, expect, it } from 'vitest';

/**
 * Item 2 pin: the one-hook refactor of the binding inputs adds no render. One Input bound through `formconfig` in a
 * Form (rc-webapp shape, store through the contract); typing one character commits the tree a fixed number of times.
 * Measured on 5d003f9c before the refactor; equal after.
 */
type State = { name: string };
const makeStore = () => {
  const initialState = withInitialState<State>({ name: '' });
  const G = new ReduxGenerator<typeof initialState>();
  const slice = createSlice({ name: 'pin', initialState, reducers: { ...G.genAll(initialState) } });
  return { store: configureStore({ reducer: slice.reducer }), actions: slice.actions };
};

const Bound = ({ actions }: { actions: ReturnType<typeof makeStore>['actions'] }) => {
  const api = useFormConfig<State>({ slice: actions, reducer: ((s: State) => s) as never, inputs: { name: {} } });
  return (
    <Form config={api.formConfig}>
      <Input label={'Name'} formconfig={api.formConfig.name} />
    </Form>
  );
};

describe('bound Input commit count', () => {
  it('typing one character commits the same number of times as before the refactor', async () => {
    const { store, actions } = makeStore();
    let commits = 0;
    const { container } = render(
      <VanguardStoreProvider store={store}>
        <Profiler id={'bound'} onRender={() => (commits += 1)}>
          <Bound actions={actions} />
        </Profiler>
      </VanguardStoreProvider>,
    );
    const input = container.querySelector('input') as HTMLInputElement;
    const user = userEvent.setup();
    await user.click(input);
    const before = commits;
    await user.keyboard('a');
    expect(store.getState().name).toBe('a');
    expect(input.value).toBe('a');
    console.log(`BOUND-INPUT-COMMITS ${commits - before}`);
    expect(commits - before).toBe(2);
  });
});
