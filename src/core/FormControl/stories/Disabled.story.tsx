import { FormHelperText, InputLabel, TextField } from '@mui/material';
import React from 'react';
import { expect, within } from 'storybook/test';
import { FormControl } from '../FormControl';
import { Story } from './_FormControl.default';

export const Disabled: Story = {
  render: () => (
    <FormControl disabled>
      <InputLabel htmlFor="disabled-input">Disabled Field</InputLabel>
      <TextField id="disabled-input" disabled />
      <FormHelperText>This field is disabled</FormHelperText>
    </FormControl>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const disabledField = canvas.getByLabelText('Disabled Field');
    await expect(disabledField).toBeInTheDocument();
  },
};
