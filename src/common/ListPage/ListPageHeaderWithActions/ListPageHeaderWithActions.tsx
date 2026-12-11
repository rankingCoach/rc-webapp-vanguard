import { ListPageProps, selectNoListPageReducerState } from "@common/ListPage/ListPage";
import React from "react";
import { useSelector } from "react-redux";
import { PageSection, PageSectionRoundedEdges } from "@common/PageSection/PageSection";
import { ListPageActions } from "./ListPageActions/ListPageActions";
import { ListPageHeader } from "./ListPageHeader/ListPageHeader";

export type ListPageHeaderWithActionsProps<T> = ListPageProps<T> & {
  testId?: string;
};
export const ListPageHeaderWithActions = <T,>(props: ListPageHeaderWithActionsProps<T>) => {
  const { title, filters = { elements: [], automaticRequest: false }, reducer, layout = "panel" } = props;

  const reducerValue = useSelector(reducer ?? selectNoListPageReducerState);
  const initialLoad = !!(reducerValue?.initialLoad ?? false);

  if (!title && !filters.elements.length) {
    return null;
  }

  // Cards layout: the filters on the page background, no card around them.
  if (layout === "cards") {
    return (
      <ListPageHeader {...props}>
        <ListPageActions {...props} />
      </ListPageHeader>
    );
  }

  return (
    <ListPageHeader {...props}>
      {/* ListPageActions renders null during initialLoad; keep the card hidden too, else it shows empty. */}
      <PageSection roundedEdges={PageSectionRoundedEdges.both} isVisible={filters.elements.length > 0 && !initialLoad}>
        <ListPageActions {...props} />
      </PageSection>
    </ListPageHeader>
  );
};
