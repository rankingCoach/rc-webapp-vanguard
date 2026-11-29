import { TextField } from '@mui/material';
import React from 'react';
import { expect, within } from 'storybook/test';
import { FormControl } from '../FormControl';
import { Story } from './_FormControl.default';

export const WithSx: Story = {
  render: () => (
    <FormControl
      sx={{
        border: '2px solid blue',
        borderRadius: '8px',
        padding: '16px',
        backgroundColor: 'lightblue',
      }}
    >
      <TextField label="Custom Styled Form Control" variant="outlined" />
    </FormControl>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const textField = canvas.getByLabelText('Custom Styled Form Control');
    await expect(textField).toBeInTheDocument();
  },
};
