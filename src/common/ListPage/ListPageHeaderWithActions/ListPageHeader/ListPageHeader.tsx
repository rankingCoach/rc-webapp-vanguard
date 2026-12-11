import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Render } from '@vanguard/Render/Render';
import React from "react";
import styles from "../ListPageHeaderWithActions.module.scss";
import { ListPageProps, selectNoListPageReducerState } from "@common/ListPage/ListPage";
import { FlatPage } from "@common/FlatPage/FlatPage";
import { useSelector } from "react-redux";

export type ListPageHeaderProps<T> = ListPageProps<T> & {
  testId?: string;
  children?: React.ReactNode;
};

/** Flat page title for a list page; `children` is the card body rendered under it. */
export const ListPageHeader = <T,>(props: ListPageHeaderProps<T>) => {
  const {
    testId,
    title,
    subTitle,
    action,
    reducer,
    headerAdditionalInformation,
    headerCustomSection,
    replacements,
    children,
  } = props;

  const reducerValue = useSelector(reducer ?? selectNoListPageReducerState);
  const initialLoad = !!(reducerValue?.initialLoad ?? false);

  return (
    <FlatPage
      testId={testId ?? "ListPage_Header"}
      title={title || undefined}
      description={subTitle}
      replacements={replacements}
      headerActionArea={
        action ? (
          <Button size={ButtonSizes.extraLarge}
            type={action.type === "secondary" ? ButtonTypes.muted : undefined}
            testId={action.testId}
            iconLeft={action?.iconLeft}
            onClick={action?.cta}
            isLoading={action?.loading}
            disabled={action?.disabled}
          >
            {action?.text}
          </Button>
        ) : (
          headerAdditionalInformation
        )
      }
    >
      <Render if={!initialLoad}>
        <AnimatedConditional condition={!!headerCustomSection}>
          <div className={styles.customSection}>{headerCustomSection}</div>
        </AnimatedConditional>
      </Render>
      {children}
    </FlatPage>
  );
};
