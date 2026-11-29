import { InputLabel, TextField } from '@mui/material';
import React from 'react';
import { expect, within } from 'storybook/test';
import { FormControl } from '../FormControl';
import { Story } from './_FormControl.default';

export const Required: Story = {
  render: () => (
    <FormControl required>
      <InputLabel htmlFor="required-input">Required Field</InputLabel>
      <TextField id="required-input" />
    </FormControl>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const label = canvas.getByText('Required Field');
    await expect(label).toBeInTheDocument();
    // MUI removal (owner decision 2026-11-29): FormControl no longer hands `required` to MUI children through MUI's
    // context, so the MUI InputLabel shows no asterisk (the prop is ignored with a dev warning).
    await expect(canvas.queryByText('*')).toBeNull();
  },
};
