import React, { useRef, useState } from "react";
import { AIAssistant } from "../AIAssistant";
import { Textarea } from "@vanguard/Textarea/Textarea";
import { within, expect } from "storybook/test";
import {
  Story,
  createMockGenerateCallback,
  createMockAdjustCallback,
  createMockOnKeepCallback,
  createMockOnCloseCallback,
  createMockOnPanelStatusChange,
  Container
} from "./_AIAssistant.default";

export const WithCallbacks: Story = {
  args: {
    anchorElem: null,
    generateCallback: createMockGenerateCallback(),
    adjustCallback: createMockAdjustCallback(),
    onKeepCallback: createMockOnKeepCallback(),
    onCloseCallback: createMockOnCloseCallback(),
    onPanelStatusChange: createMockOnPanelStatusChange(),
    value: "",
    setValue: () => {},
  },
  render: (args) => {
    const [text, setText] = useState("");
    const anchorRef = useRef<HTMLDivElement>(null);

    return (
      <Container>
        <div ref={anchorRef}>
          <AIAssistant
            {...args}
            anchorElem={anchorRef.current}
            value={text}
            setValue={setText}
          >
            <Textarea
              value={text}
              counter={false}
              onValueChange={(value) => setText(value)}
            />
          </AIAssistant>
        </div>
      </Container>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const generateButton = canvas.getByRole("button", { name: /generate/i });
    await expect(generateButton).toBeInTheDocument();
  },
};