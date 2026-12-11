import {
  type AIAssistantAdjustCallback,
  type AIAssistantAdjustOptions,
  type AIAssistantStatus,
} from '@vanguard/AIAssistant/AIAssistant';
import { useEffect, useRef, useState } from 'react';

/** The last request the assistant made, repeated by "Try again". */
type FormAiAssistantRequest =
  | { kind: 'generate'; command?: string }
  | { kind: 'adjust'; text: string; option: AIAssistantAdjustOptions; command?: string };

export interface UseFormAiAssistantProps {
  /** The field's text. */
  value: string;
  /** Writes the accepted answer into the field ("Keep"). */
  setValue: (text: string) => void;
  /** The consumer's generate request (as Vanguard `AIAssistant`'s): resolves to the text. */
  generateCallback: (command?: string, keepShort?: boolean) => Promise<string>;
  /** The consumer's adjust request (as Vanguard `AIAssistant`'s). */
  adjustCallback: AIAssistantAdjustCallback;
  /** Generating asks for a command first. */
  needsCommandOnGenerate?: boolean;
  keepShort?: boolean;
  onKeepCallback?: () => void;
  /** Vanguard's status names, so a caller that tracked `AIAssistant`'s panel keeps working. */
  onStatusChange?: (status: AIAssistantStatus) => void;
}

export type FormAiAssistant = ReturnType<typeof useFormAiAssistant>;

/**
 * The state of the AI assistant in a form (sweep P33), Vanguard `AIAssistant`'s requests with the answer kept in the
 * assistant until it is accepted: `needsCommand` (the command field), `adjust` (the command field for changing the
 * text), `writing`, `open` (the answer with its actions), `closed`. The field changes only on "Keep". A request that
 * was cancelled or closed is ignored when it answers. A failed generate closes the assistant (the consumer's callback
 * shows its error, as with Vanguard); a failed adjust returns to where it started.
 */
export const useFormAiAssistant = (props: UseFormAiAssistantProps) => {
  const {
    value,
    setValue,
    generateCallback,
    adjustCallback,
    needsCommandOnGenerate = false,
    keepShort,
    onKeepCallback,
    onStatusChange,
  } = props;
  const [status, setStatus] = useState<AIAssistantStatus>('closed');
  const [answer, setAnswer] = useState('');
  const [lastRequest, setLastRequest] = useState<FormAiAssistantRequest | null>(null);
  const [statusBeforeWriting, setStatusBeforeWriting] = useState<AIAssistantStatus>('closed');
  const requestNumber = useRef(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: callers pass an inline callback; only a status change reports
  useEffect(() => {
    onStatusChange?.(status);
  }, [status]);

  // The text an adjustment works on: the answer, or the field's own text before there is one
  const workingText = answer !== '' ? answer : value;

  const run = (request: FormAiAssistantRequest) => {
    const startedFrom = status === 'writing' ? statusBeforeWriting : status;
    const currentRequest = ++requestNumber.current;
    setStatusBeforeWriting(startedFrom);
    setStatus('writing');
    const pending =
      request.kind === 'generate'
        ? generateCallback(request.command, keepShort)
        : adjustCallback(request.text, request.option, request.command, {
            keywordsToInclude: [],
            useHtml: false,
            keepShort,
          });
    pending.then(
      (text) => {
        if (currentRequest !== requestNumber.current) {
          return;
        }
        setAnswer(text);
        setLastRequest(request);
        setStatus('open');
      },
      () => {
        if (currentRequest !== requestNumber.current) {
          return;
        }
        if (request.kind === 'generate') {
          setAnswer('');
          setStatus('closed');
          return;
        }
        setStatus(startedFrom);
      },
    );
  };

  const open = () => {
    if (needsCommandOnGenerate) {
      setStatus('needsCommand');
      return;
    }
    run({ kind: 'generate' });
  };

  const close = () => {
    requestNumber.current++;
    setAnswer('');
    setStatus('closed');
  };

  const submitCommand = (command: string) => {
    if (status === 'adjust') {
      run({ kind: 'adjust', text: workingText, option: 'command', command });
      return;
    }
    run({ kind: 'generate', command });
  };

  const adjust = (option: AIAssistantAdjustOptions) => run({ kind: 'adjust', text: workingText, option });

  const startAdjustCommand = () => setStatus('adjust');

  const retry = () => (lastRequest ? run(lastRequest) : open());

  const keep = () => {
    setValue(answer);
    onKeepCallback?.();
    close();
  };

  const cancelWriting = () => {
    requestNumber.current++;
    setStatus(statusBeforeWriting);
  };

  return {
    status,
    answer,
    setAnswer,
    workingText,
    open,
    close,
    submitCommand,
    adjust,
    startAdjustCommand,
    retry,
    keep,
    cancelWriting,
  };
};
