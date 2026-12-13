import { SbDecorator } from "@test-utils/get-storybook-decorator";

import styles from "./_Spacing.stories.module.scss";
import examples from "./spacing-story-examples.json";

export default {
  ...SbDecorator({
    title: "Vanguard/Spacing",
    component: null,
  }),
};

export const Primary = () => (
  <div className={styles.gallery}>
    {examples.map((example) => (
      <div key={example} className={styles.example} data-example={example} style={{ border: "1px solid var(--p100)" }}>
        {example.replace(/-([a-z0-9])/g, (_match, character) => character.toUpperCase())}
      </div>
    ))}
  </div>
);
