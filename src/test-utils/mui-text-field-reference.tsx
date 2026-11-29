import { InputLabel, InputLabelProps, TextField, TextFieldProps } from '@mui/material';
import React from 'react';
import { TextFieldReferenceContext } from '../core/_internal/InputBase/text-field-reference-seam';

type CompatibleInputLabelProps = InputLabelProps & { vanguardComponent?: React.ElementType };

// TextField v9's slot component prop becomes `as`, which would bypass FormLabel.
// Forward the legacy component at InputLabel's public component boundary instead.
const CompatibleInputLabel = React.forwardRef<HTMLLabelElement, CompatibleInputLabelProps>(
  ({ vanguardComponent, ...props }, ref) => <InputLabel {...props} component={vanguardComponent} ref={ref} />,
);
CompatibleInputLabel.displayName = 'CompatibleInputLabel';

/** MUI's TextField as the removed MUI route rendered it (formerly MuiTextFieldFallback); gets the mapped props. */
const MuiTextFieldReference = (props: TextFieldProps) => (
  <TextField
    {...props}
    slots={{ ...props.slots, inputLabel: props.slots?.inputLabel ?? (CompatibleInputLabel as never) }}
  />
);

/**
 * Test-side only: renders every Vanguard text field below it through MUI's TextField, the frozen reference of the
 * removed MUI route (MUI stays a devDependency for references). Used by parity stories for the reference pane.
 */
export const MuiTextFieldReferenceProvider = ({ children }: { children?: React.ReactNode }) => (
  <TextFieldReferenceContext.Provider value={MuiTextFieldReference as React.ComponentType<Record<string, unknown>>}>
    {children}
  </TextFieldReferenceContext.Provider>
);
