import '@testing-library/jest-dom/vitest';
import {
  EditSocialMediaLinksForm,
  type SocialMediaNetwork,
} from '@common/EditSocialMediaLinksForm/EditSocialMediaLinksForm';
import { useFormConfig } from '@custom-hooks/useFormConfig';
import { ReduxGenerator, withInitialState } from '@helpers/redux-common';
import { combineReducers, configureStore, createSlice } from '@reduxjs/toolkit';
import { render } from '@test-utils/test-utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Form, type FormStatus } from '@vanguard/Form/Form';
import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { describe, expect, it } from 'vitest';

/**
 * Host-Form integration of a common view: it builds the host's store (useFormConfig takes a slice), so it lives with
 * Form, outside src/common, whose boundary forbids store imports (scripts/_common-boundary.spec.ts).
 *
 * Review 27 F1: the view's URL Inputs mount inside the view, out of reach of the host Form's child walk. With
 * `fieldNames` they bind through the Form context (`field`), so typing validates against the host config and a removed
 * row reaches the Form (its binding's childRemoved), which re-runs the host's onChange as rc 4.0 did.
 */
type Links = { facebook: string; instagram: string };
const saved: Links = { facebook: 'https://facebook.com/bakery', instagram: '' };
const initialState = withInitialState<Links>(saved);
const G = new ReduxGenerator<typeof initialState>();
const slice = createSlice({ name: 'links', initialState, reducers: { ...G.genAll(initialState) } });
const setters = { facebook: slice.actions.setFacebook, instagram: slice.actions.setInstagram } as const;
const reducer = ((s: { f: Links }) => s.f) as never;
const mkStore = (actions: string[] = []) =>
  configureStore({
    reducer: combineReducers({ f: slice.reducer }),
    middleware: (defaults) =>
      defaults().concat(() => (next) => (action) => {
        actions.push((action as { type: string }).type);
        return next(action);
      }),
  });

type Seen = { status: FormStatus<unknown>; facebook: string };

const Host = (props: { seen: Seen[]; withFieldNames: boolean }) => {
  const dispatch = useDispatch();
  const urls = useSelector((s: { f: Links }) => s.f);
  const [active, setActive] = useState<SocialMediaNetwork[]>(['facebook']);
  const api = useFormConfig<Links>({
    slice: slice.actions,
    reducer,
    inputs: {
      facebook: { validation: { required: false, urlFormat: true } },
      instagram: { validation: { required: false, urlFormat: true } },
    },
  });
  return (
    <Form config={api.formConfig} onChange={(status) => props.seen.push({ status, facebook: urls.facebook })}>
      <EditSocialMediaLinksForm
        activeNetworks={active}
        urls={urls}
        fieldNames={props.withFieldNames ? { facebook: 'facebook', instagram: 'instagram' } : undefined}
        onUrlChange={(network, value) => dispatch(setters[network as keyof Links](value))}
        onRemoveNetwork={(network) => {
          setActive((rows) => rows.filter((row) => row !== network));
          dispatch(setters[network as keyof Links](''));
        }}
      />
    </Form>
  );
};

describe('EditSocialMediaLinksForm inside a host Form (fieldNames)', () => {
  it('removing a saved link reaches the Form: its onChange runs again and sees the cleared URL', async () => {
    const user = userEvent.setup();
    const seen: Seen[] = [];
    render(<Host seen={seen} withFieldNames />, { customStore: mkStore() });
    const before = seen.length;

    await user.click(screen.getByRole('button', { name: 'Remove Facebook' }));

    expect(seen.length).toBeGreaterThan(before);
    expect(seen.at(-1)?.facebook).toBe('');
  });

  it('an invalid URL makes the Form invalid; a valid change makes it valid with changes', async () => {
    const user = userEvent.setup();
    const seen: Seen[] = [];
    render(<Host seen={seen} withFieldNames />, { customStore: mkStore() });
    const url = screen.getByRole('textbox', { name: 'Facebook URL' });

    await user.clear(url);
    await user.type(url, 'not a url');
    expect(seen.at(-1)?.status.isValid).toBe(false);

    await user.clear(url);
    await user.type(url, 'https://facebook.com/cafe');
    expect(seen.at(-1)?.status).toMatchObject({ isValid: true, hasChanges: true });
  });

  // Review 28 F1: a network bound through fieldNames is written by its Form binding only; onUrlChange is for unbound
  // networks. One keystroke, one write, either way.
  it.each([
    ['bound through fieldNames', true],
    ['unbound (onUrlChange)', false],
  ])('one keystroke in a %s URL writes the store once', async (_, withFieldNames) => {
    const user = userEvent.setup();
    const actions: string[] = [];
    render(<Host seen={[]} withFieldNames={withFieldNames} />, { customStore: mkStore(actions) });
    const url = screen.getByRole('textbox', { name: 'Facebook URL' });
    await user.click(url);
    actions.length = 0;

    await user.type(url, 'x');

    expect(actions.filter((type) => type === slice.actions.setFacebook.type)).toHaveLength(1);
  });
});
