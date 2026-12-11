import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useEditorBridge } from './use-editor-bridge';

const renderBridge = (editorUrl: string) => {
  const frame = document.body.appendChild(document.createElement('iframe'));
  return renderHook(() => useEditorBridge({ iframeRef: { current: frame }, editorUrl })).result.current;
};

describe('useEditorBridge', () => {
  it('connects to a preview with an origin', () => {
    expect(renderBridge('https://preview.example.test/').status).toBe('connecting');
  });

  it('stays idle for a page with an opaque origin (no message can be addressed to it)', () => {
    expect(renderBridge('data:text/html,%3Cp%3Esite%3C/p%3E').status).toBe('idle');
  });
});
