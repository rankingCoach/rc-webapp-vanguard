import { Switch } from '@vanguard/Switch/Switch';
import React from 'react';
import { EditorMode } from '../editor-bridge.types';

export interface EditModeToggleProps {
  /** Current bridge mode — `edit` selects editable units, `browse` lets the site navigate. */
  mode: EditorMode;
  /** Fires with the next mode when the switch is flipped. */
  onChange: (mode: EditorMode) => void;
  /** True until the bridge handshake completes — there is nothing to toggle yet. */
  disabled?: boolean;
  className?: string;
}

/**
 * Topbar switch toggling the preview between edit mode (click to select editable
 * units) and browse mode (the site is interactive and internal links navigate).
 */
export const EditModeToggle = (props: EditModeToggleProps) => {
  const { mode, onChange, disabled = false, className } = props;

  return (
    <Switch
      value={mode === 'edit'}
      disabled={disabled}
      size="big"
      labelPos="left"
      className={className}
      testId="edit-mode-toggle"
      onChange={(event) => onChange(event.target.checked ? 'edit' : 'browse')}
    >
      Selection mode
    </Switch>
  );
};
