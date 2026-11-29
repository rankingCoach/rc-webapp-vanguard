import { FormHelperText, InputLabel, TextField } from '@mui/material';
import React from 'react';
import { expect, within } from 'storybook/test';
import { FormControl } from '../FormControl';
import { Story } from './_FormControl.default';

export const ErrorState: Story = {
  render: () => (
    <FormControl error>
      <InputLabel htmlFor="error-input">Name</InputLabel>
      <TextField id="error-input" error />
      <FormHelperText>This field is required</FormHelperText>
    </FormControl>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const errorText = canvas.getByText('This field is required');
    await expect(errorText).toBeInTheDocument();
  },
};
