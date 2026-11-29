import { TextField } from '@mui/material';
import React from 'react';
import { expect, within } from 'storybook/test';
import { FormControl } from '../FormControl';
import { Story } from './_FormControl.default';

export const Default: Story = {
  render: () => (
    <FormControl>
      <TextField label="Default Form Control" variant="outlined" />
    </FormControl>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const textField = canvas.getByLabelText('Default Form Control');
    await expect(textField).toBeInTheDocument();
  },
};
