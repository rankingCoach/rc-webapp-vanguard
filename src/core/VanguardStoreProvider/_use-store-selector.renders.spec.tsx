import { configureStore, createSlice } from '@reduxjs/toolkit';
import { act, render } from '@testing-library/react';
import React from 'react';
import { Provider, useSelector } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { useStoreSelector } from './use-store-selector';
import { VanguardStoreProvider } from './VanguardStoreProvider';

/**
 * useStoreSelector (useFormConfig's `reducer` read, Redux removal) renders exactly as often as react-redux
 * useSelector for the same selector and dispatch sequence: no extra renders, including a selector that builds a new
 * object and dispatches that leave the selected state unchanged. Pinned equal (react-redux is the reference, test-only).
 */
const slice = createSlice({
  name: 'f',
  initialState: { form: { a: '' }, other: 0 },
  reducers: {
    setA: (s, a: { payload: string }) => ({ ...s, form: { a: a.payload } }),
    bumpOther: (s) => ({ ...s, other: s.other + 1 }),
    noop: (s) => s,
  },
});
type St = ReturnType<typeof slice.reducer>;
const selectForm = (s: St) => s.form;
const selectNewObject = (s: St) => ({ a: s.form.a });

type Counter = { renders: number };
const Own = ({ counter, selector }: { counter: Counter; selector: (s: St) => unknown }) => {
  counter.renders += 1;
  useStoreSelector(selector);
  return null;
};
const Reference = ({ counter, selector }: { counter: Counter; selector: (s: St) => unknown }) => {
  counter.renders += 1;
  useSelector(selector);
  return null;
};

const run = (impl: 'own' | 'react-redux', selector: (s: St) => unknown) => {
  const store = configureStore({ reducer: slice.reducer });
  const counter: Counter = { renders: 0 };
  render(
    impl === 'own' ? (
      <VanguardStoreProvider store={store}>
        <Own counter={counter} selector={selector} />
      </VanguardStoreProvider>
    ) : (
      <Provider store={store}>
        <Reference counter={counter} selector={selector} />
      </Provider>
    ),
  );
  for (const action of [
    slice.actions.bumpOther(),
    slice.actions.noop(),
    slice.actions.setA('x'),
    slice.actions.setA('x'),
  ]) {
    act(() => {
      store.dispatch(action);
    });
  }
  return counter.renders;
};

describe('useStoreSelector render count equals react-redux useSelector', () => {
  it.each([
    ['stable slice selector', selectForm],
    ['selector building a new object', selectNewObject],
  ] as const)('%s', (_name, selector) => {
    expect(run('own', selector as never)).toBe(run('react-redux', selector as never));
  });
});
