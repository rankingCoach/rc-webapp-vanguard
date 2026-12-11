import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { type UseFormAiAssistantProps, useFormAiAssistant } from './use-form-ai-assistant';

/** A promise the test settles itself. */
const deferred = <Value>() => {
  let resolve: (value: Value) => void = () => undefined;
  let reject: (reason?: unknown) => void = () => undefined;
  const promise = new Promise<Value>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
};

const renderAssistant = (overrides: Partial<UseFormAiAssistantProps> = {}) => {
  const props: UseFormAiAssistantProps = {
    value: '',
    setValue: vi.fn(),
    generateCallback: vi.fn(() => Promise.resolve('Generated text')),
    adjustCallback: vi.fn(() => Promise.resolve('Adjusted text')),
    needsCommandOnGenerate: true,
    onStatusChange: vi.fn(),
    ...overrides,
  };
  const hook = renderHook((hookProps: UseFormAiAssistantProps) => useFormAiAssistant(hookProps), {
    initialProps: props,
  });
  return { ...hook, props };
};

describe('useFormAiAssistant', () => {
  it('asks for a command first, writes, and keeps the answer in the assistant until it is taken', async () => {
    const { result, props } = renderAssistant();

    act(() => result.current.open());
    expect(result.current.status).toBe('needsCommand');

    await act(async () => result.current.submitCommand('Write about our open day'));
    expect(props.generateCallback).toHaveBeenCalledWith('Write about our open day', undefined);
    expect(result.current.status).toBe('open');
    expect(result.current.answer).toBe('Generated text');
    expect(props.setValue).not.toHaveBeenCalled();

    act(() => result.current.keep());
    expect(props.setValue).toHaveBeenCalledWith('Generated text');
    expect(result.current.status).toBe('closed');
    expect(result.current.answer).toBe('');
  });

  it("generates at once without a command and reports Vanguard's status names", async () => {
    const pending = deferred<string>();
    const { result, props } = renderAssistant({
      needsCommandOnGenerate: false,
      keepShort: true,
      generateCallback: vi.fn(() => pending.promise),
    });

    act(() => result.current.open());
    expect(props.generateCallback).toHaveBeenCalledWith(undefined, true);
    expect(props.onStatusChange).toHaveBeenLastCalledWith('writing');

    await act(async () => pending.resolve('Generated text'));
    expect(props.onStatusChange).toHaveBeenLastCalledWith('open');
  });

  it('ignores an answer that arrives after the writing was cancelled', async () => {
    const pending = deferred<string>();
    const { result } = renderAssistant({ generateCallback: vi.fn(() => pending.promise) });

    act(() => result.current.open());
    act(() => result.current.submitCommand('Write about our open day'));
    expect(result.current.status).toBe('writing');

    act(() => result.current.cancelWriting());
    expect(result.current.status).toBe('needsCommand');

    await act(async () => pending.resolve('Late text'));
    expect(result.current.status).toBe('needsCommand');
    expect(result.current.answer).toBe('');
  });

  it('adjusts the answer, repeats the last request on Try again, and discards without touching the field', async () => {
    const { result, props } = renderAssistant({ value: 'My own text' });

    act(() => result.current.open());
    await act(async () => result.current.submitCommand(''));
    await act(async () => result.current.adjust('shorten'));
    expect(props.adjustCallback).toHaveBeenCalledWith('Generated text', 'shorten', undefined, {
      keywordsToInclude: [],
      useHtml: false,
      keepShort: undefined,
    });
    expect(result.current.answer).toBe('Adjusted text');

    await act(async () => result.current.retry());
    expect(props.adjustCallback).toHaveBeenCalledTimes(2);

    act(() => result.current.close());
    expect(props.setValue).not.toHaveBeenCalled();
    expect(result.current.status).toBe('closed');
  });

  it("adjusts the field's own text before there is an answer, with an own command", async () => {
    const { result, props } = renderAssistant({ value: 'My own text' });

    act(() => result.current.open());
    act(() => result.current.startAdjustCommand());
    expect(result.current.status).toBe('adjust');

    await act(async () => result.current.submitCommand('Make it sound warmer'));
    expect(props.adjustCallback).toHaveBeenCalledWith(
      'My own text',
      'command',
      'Make it sound warmer',
      expect.any(Object),
    );
    expect(result.current.answer).toBe('Adjusted text');
  });

  it('closes after a failed generate and returns to the answer after a failed adjust', async () => {
    const { result } = renderAssistant({
      generateCallback: vi.fn(() => Promise.reject(new Error('budget'))),
    });

    act(() => result.current.open());
    await act(async () => result.current.submitCommand('Write about our open day'));
    expect(result.current.status).toBe('closed');

    const adjustFailure = renderAssistant({ adjustCallback: vi.fn(() => Promise.reject(new Error('failed'))) });
    act(() => adjustFailure.result.current.open());
    await act(async () => adjustFailure.result.current.submitCommand(''));
    await act(async () => adjustFailure.result.current.adjust('expand'));
    expect(adjustFailure.result.current.status).toBe('open');
    expect(adjustFailure.result.current.answer).toBe('Generated text');
  });
});
