import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Item 2 (owner: form state is Form's job): the 8 binding inputs read their form state through ONE hook,
 * `useFieldBinding(useResolvedFormConfig(...))`. No `formconfig.x` / `formconfig?.x` member access (read or write) is
 * left in these files; passing the object on (forwarding, consumer callbacks, effect deps) is fine.
 */
const BINDING_INPUTS = [
  'src/core/_internal/InputBase/InputBase.tsx',
  'src/core/CheckBox/CheckBox.tsx',
  'src/core/Slider/Slider.tsx',
  'src/core/Autocomplete/Autocomplete.tsx',
  'src/core/ColorPicker/ColorPicker.tsx',
  'src/core/DateRangeInput/DateRangeInput.tsx',
  'src/core/TimePicker/TimePicker.tsx',
  'src/core/DatePicker/DatePickerShell.tsx',
];

const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const DIRECT = /\bformconfig\s*\??\.\s*[A-Za-z_$]/g;

const directAccesses = (file: string) =>
  stripComments(fs.readFileSync(path.resolve(file), 'utf8'))
    .split('\n')
    .flatMap((line, i) => (line.match(DIRECT) ? [`${file}:${i + 1}: ${line.trim()}`] : []));

describe('binding inputs read form state only through useFieldBinding', () => {
  it.each(BINDING_INPUTS)('%s has no direct formconfig member access', (file) => {
    expect(directAccesses(file)).toEqual([]);
  });

  it('the guard sees a direct access', () => {
    expect('x = formconfig?.stateValue; y = formconfig.hasError'.match(DIRECT)).toHaveLength(2);
    expect(stripComments('// formconfig.stateValue\nconst a = 1; /* formconfig?.x */').match(DIRECT)).toBeNull();
  });
});
