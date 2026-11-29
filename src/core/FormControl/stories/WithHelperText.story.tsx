import { FormHelperText, InputLabel, TextField } from '@mui/material';
import React from 'react';
import { expect, within } from 'storybook/test';
import { FormControl } from '../FormControl';
import { Story } from './_FormControl.default';

export const WithHelperText: Story = {
  render: () => (
    <FormControl>
      <InputLabel htmlFor="my-input">Email address</InputLabel>
      <TextField id="my-input" type="email" />
      <FormHelperText>We'll never share your email.</FormHelperText>
    </FormControl>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const helperText = canvas.getByText("We'll never share your email.");
    await expect(helperText).toBeInTheDocument();
  },
};
