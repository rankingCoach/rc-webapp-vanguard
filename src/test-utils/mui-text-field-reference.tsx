import { InputLabel, InputLabelProps, TextField, TextFieldProps } from '@mui/material';
import React from 'react';
import { TextFieldReference, TextFieldReferenceContext } from '../core/_internal/InputBase/text-field-reference-seam';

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
 * Test-side only (MUI stays a devDependency for references). `mode="unmodelled"` (default) sends exactly the fields the
 * removed MUI route used to take to MUI's TextField, as before the MUI removal; `mode="all"` sends every Vanguard text
 * field below it. An outer `all` provider wins over an inner one, like the theme default it replaces.
 */
export const MuiTextFieldReferenceProvider = ({
  children,
  mode = 'unmodelled',
}: {
  children?: React.ReactNode;
  mode?: TextFieldReference['mode'];
}) => {
  const outer = React.useContext(TextFieldReferenceContext);
  const value = React.useMemo<TextFieldReference>(
    () =>
      outer?.mode === 'all'
        ? outer
        : { component: MuiTextFieldReference as React.ComponentType<Record<string, unknown>>, mode },
    [outer, mode],
  );
  return <TextFieldReferenceContext.Provider value={value}>{children}</TextFieldReferenceContext.Provider>;
};
