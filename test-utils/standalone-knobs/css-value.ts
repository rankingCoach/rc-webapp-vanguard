// An unknown function is a valid custom property token and invalid in the consuming declarations.
export const invalidWitnessValue = 'vanguard-invalid-knob-value()';

export function witnessDeclaration(id: string, property: string, value: string) {
  // The label patch knob is the colour weight inside the expression used by InputBase.
  if (id === 'field.labelPatchOpacity' && property === 'background-color') {
    return `color-mix(in srgb, currentColor ${value}, transparent)`;
  }
  return value;
}
