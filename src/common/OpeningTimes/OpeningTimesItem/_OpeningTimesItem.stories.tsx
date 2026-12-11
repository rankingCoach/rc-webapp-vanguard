import React from "react";
import { OpeningTimesItem, OpeningTimesItemProps } from "./OpeningTimesItem";
import { SbDecorator } from "@test-utils/get-storybook-decorator";

export default {
  ...SbDecorator({
  title: "BuildingBlocks/OpeningTimes/OpeningTimesItem",
  component: OpeningTimesItem,
}),
};

const monday: OpeningTimesItemProps = {
  dayOfWeek: "monday",
  open: true,
  openAllDay: false,
  intervals: [{ from: "09:00", to: "17:00" }],
  alwaysOpen: false,
  noHoursAvailable: false,
  showAmPm: false,
};

export const OpeningTimesItemStory = (props: Partial<OpeningTimesItemProps>) => {
  return (
    <div style={{ width: "100%", height: "100%" }}>
      <OpeningTimesItem {...monday} {...props} />
    </div>
  );
};
