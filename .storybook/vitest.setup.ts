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
// Two measured failure modes (old setup, 182 story files, load 18-21), both ending in a ~30 s hook timeout because the
// hover's action timeout is the hook's remaining time:
// 1. Selector drift. userEvent.hover(element) sends Playwright a selector generated in the page; for an anonymous div it
//    is positional and unanchored (`div:nth-child(5)`), which also matches story content (GoogleMaps markers: strict mode
//    violation, 2 elements). The park has an id, so its selector names only the park.
// 2. Scrolled runner page. The orchestrator page around the test iframe has `overflow: hidden`, but a story's focus or
//    scrollIntoView still scrolls it (measured: iframe top at -3 px); the 2 px park at top:0 then sits above the viewport
//    and Playwright retries "element is outside of the viewport" until the timeout. Every story starts with that page
//    scrolled back to its designed origin.
// When the pointer already rests on the park (`:hover`) and the page did not move, the story starts there: no command.
const POINTER_PARK = "data-vitest-pointer-park";
const POINTER_PARK_ID = "vitest-pointer-park";
/** Scrolls the runner page around this test iframe back to its origin; true when it was scrolled. */
const unscrollRunnerPage = (): boolean => {
  const frame = window.frameElement;
  if (!frame) return false;
  let moved = false;
  for (let el: Element | null = frame.parentElement; el; el = el.parentElement) {
    moved ||= el.scrollTop !== 0 || el.scrollLeft !== 0;
    el.scrollTop = 0;
    el.scrollLeft = 0;
  }
  moved ||= window.parent.scrollX !== 0 || window.parent.scrollY !== 0;
  window.parent.scrollTo(0, 0);
  return moved;
};
beforeEach(async () => {
  const moved = unscrollRunnerPage();
  let park = document.getElementById(POINTER_PARK_ID);
  if (!park) {
    park = document.createElement("div");
    park.id = POINTER_PARK_ID;
    park.setAttribute(POINTER_PARK, "");
    park.setAttribute("aria-hidden", "true");
    park.style.cssText = "position:fixed;top:0;left:8px;width:2px;height:2px;z-index:2147483647;";
    document.body.appendChild(park);
  }
  // after a scroll the :hover state may still be the old one: hover again
  if (!moved && park.matches(":hover")) return;
  await userEvent.hover(park);
});
