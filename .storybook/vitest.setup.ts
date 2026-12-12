import { beforeAll, beforeEach } from "vitest";
import { userEvent } from "vitest/browser";
import { setProjectAnnotations } from "@storybook/react-vite";
import * as projectAnnotations from "./preview";

// This is an important step to apply the right configuration when testing your stories.
// More info at: https://storybook.js.org/docs/api/portable-stories/portable-stories-vitest#setprojectannotations
const project = setProjectAnnotations([projectAnnotations]);

const suppressedWarnings = [
  "MUI: You have provided an out-of-range value",
  // Add more strings to suppress here
];

const originalConsoleWarn = console.warn;

console.warn = (message, ...args) => {
  if (typeof message === "string" && suppressedWarnings.some((warning) => message.includes(warning))) {
    return;
  }
  originalConsoleWarn(message, ...args);
};
beforeAll(project.beforeAll);

// All story files run in one Playwright page, so the real mouse stays wherever the previous story left it and a
// rest-state read in the next file can see :hover (reproduced: SliderParity → PaginationParity). Before every story,
// rest the real pointer on a fixed 2x2 park near the top-left (left:8px, clear of the per-story 4x4 parks of
// 63de883f): its :hover chain is park → body → html, never story content. Appended once per test document;
// aria-hidden, no role or text, so cleanup and a11y checks ignore it. No catch: a failing hover fails the story.
//
// The park has an id: userEvent.hover(element) sends Playwright a selector generated in the page, and for an anonymous
// div that selector is positional (its index among body's children). Body children come and go between stories
// (portals of the previous story leave on their own timers); when one leaves while the hover command is in flight
// (longer under load), the positional selector names no element or another one, and Playwright waits for it until
// the hook times out (the action timeout is the hook's remaining time). An id selector cannot drift.
// When the pointer already rests on the park (`:hover`), the story starts there: no command, no wait.
const POINTER_PARK = "data-vitest-pointer-park";
const POINTER_PARK_ID = "vitest-pointer-park";
beforeEach(async () => {
  let park = document.getElementById(POINTER_PARK_ID);
  if (!park) {
    park = document.createElement("div");
    park.id = POINTER_PARK_ID;
    park.setAttribute(POINTER_PARK, "");
    park.setAttribute("aria-hidden", "true");
    park.style.cssText = "position:fixed;top:0;left:8px;width:2px;height:2px;z-index:2147483647;";
    document.body.appendChild(park);
  }
  if (park.matches(":hover")) return;
  await userEvent.hover(park);
});
