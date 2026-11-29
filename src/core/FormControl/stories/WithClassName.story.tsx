import { TextField } from '@mui/material';
import React from 'react';
import { expect, within } from 'storybook/test';
import { FormControl } from '../FormControl';
import { Story } from './_FormControl.default';

export const WithClassName: Story = {
  render: () => (
    <FormControl className="custom-form-control-class">
      <TextField label="Form Control with Custom Class" variant="outlined" />
    </FormControl>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const textField = canvas.getByLabelText('Form Control with Custom Class');
    await expect(textField).toBeInTheDocument();
    // The className should be applied to the FormControl wrapper
    const formControl = textField.closest('.custom-form-control-class');
    await expect(formControl).toBeInTheDocument();
  },
};
