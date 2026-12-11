import React, { useRef, useState } from 'react';
import { AgentFace, AgentFaceMood } from '../AgentFace';
import { Story, stageStyles } from './_AgentFace.default';

export default {};
const ChatFlowDemo = () => {
  const [mood, setMood] = useState<AgentFaceMood>('idle');
  const [value, setValue] = useState('');
  const [bubbleText, setBubbleText] = useState("Hi, I'm Ado!");
  const [bubbleEnabled, setBubbleEnabled] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  const prevMood = useRef<AgentFaceMood>('idle');

  const onFocus = () => {
    prevMood.current = mood;
    setMood('reading');
  };
  const onBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (e.relatedTarget !== submitRef.current) setMood(prevMood.current);
  };

  const onSubmit = () => {
    if (!value.trim()) return;
    setValue('');
    inputRef.current?.blur();
    setBubbleEnabled(false);
    setMood('thinking');
    window.setTimeout(() => {
      setMood('success');
      setBubbleText("It's done!");
      setBubbleEnabled(true);
      window.setTimeout(() => {
        setMood('idle');
        setBubbleEnabled(false);
      }, 1200);
    }, 2000);
  };

  return (
    <div style={stageStyles}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
        <AgentFace mood={mood} size={260} bubbleText={bubbleText} bubbleOpen={bubbleEnabled ? undefined : false} />
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', width: 380 }}>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onFocus={onFocus}
            onBlur={onBlur}
            onKeyDown={(e) => e.key === 'Enter' && onSubmit()}
            placeholder="Type something…"
            style={{
              flex: 1,
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid #cfd9dc',
              fontSize: 14,
              outline: 'none',
            }}
          />
          <button
            ref={submitRef}
            onClick={onSubmit}
            style={{
              width: 40,
              height: 40,
              border: '1px solid #00495D',
              background: 'transparent',
              color: '#00495D',
              borderRadius: 8,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            aria-label="submit"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M3 8h10M9 4l4 4-4 4"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
        <p
          style={{
            fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            fontSize: 12,
            color: '#5a6b70',
            margin: 0,
            maxWidth: 380,
            textAlign: 'center',
          }}
        >
          Focus the input → <code>reading</code>. Submit → <code>thinking</code> for 2 s → <code>success</code> → back
          to <code>idle</code>.
        </p>
      </div>
    </div>
  );
};

export const ChatFlow: Story = {
  render: () => <ChatFlowDemo />,
  parameters: {
    docs: {
      description: {
        story:
          'End-to-end interaction: input focus drives `reading`, submit triggers a 2s `thinking`, then `success`, then back to `idle`. Mirrors the intended chat-input wiring.',
      },
    },
  },
};
