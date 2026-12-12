import { classNames } from '@helpers/classNames';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { TableContextType, TableProvider } from '@vanguard/Table/Table';
import React, { useContext, useEffect, useState } from 'react';

import { FooterAction } from '../FooterAction/FooterAction';
import styles from './FooterPagination.module.scss';

export type TablePaginationProps = {
  total: number;
  limit: number;
  offset: number;
  page: number;
  minPage: number;
  maxPage: number;
  step: number;
};

export interface FooterPaginationProps {
  isHidden?: boolean;
}

export interface TablePageSummaryProps {
  currentPage: number;
  pageCount: number;
}

export const TablePageSummary = ({ currentPage, pageCount }: TablePageSummaryProps) => (
  pageCount > 0 ? (
    <span className={styles.pageSummary} aria-live="polite">
      {translationService.get('Page %page% of %total%', { page: currentPage, total: pageCount }).value}
    </span>
  ) : null
);

export const FooterPagination = (props: FooterPaginationProps) => {
  const { isHidden = false } = props;
  const defaultLook = useIsDefaultVanguardLook();

  const [disabled, setDisabled] = useState<boolean>(false);
  const [disabledNext, setDisabledNext] = useState<boolean>(false);
  const [disabledBack, setDisabledBack] = useState<boolean>(false);

  const context = useContext<TableContextType>(TableProvider);
  const { data, onNextPage, onPrevPage, pagination } = context;
  const columns = data?.columns ?? [];

  const minPage = pagination?.minPage ?? 1;
  const maxPage = pagination?.maxPage ?? undefined;
  const limit = pagination?.limit ?? 1;
  const offset = pagination?.offset ?? 0;
  const total = pagination?.total ?? 1;
  const page = (offset + limit) / limit;

  useEffect(() => {
    if (offset + limit >= total) {
      setDisabled(true);
    } else {
      setDisabled(false);
    }

    setDisabledNext(parseInt(String(page)) == parseInt(String(maxPage)));
    setDisabledBack(parseInt(String(page)) == parseInt(String(minPage)));
  }, [pagination]);

  if (isHidden) {
    return null;
  }

  if (defaultLook) {
    const pageCount = limit > 0 && total > 0 ? Math.ceil(total / limit) : 0;
    const currentPage = pageCount > 0 ? Math.min(pageCount, Math.floor(offset / limit) + 1) : 0;
    return (
      <div className={styles.pageActions} data-slot="table-page-actions">
        <TablePageSummary currentPage={currentPage} pageCount={pageCount} />
        <Button
          type={ButtonTypes.secondary}
          size={ButtonSizes.small}
          ariaLabel={translationService.get('Previous page').value}
          disabled={!onPrevPage || currentPage <= 1 || (minPage > 0 && currentPage <= minPage)}
          onClick={() => onPrevPage?.(offset)}
        >
          Back
        </Button>
        <Button
          type={ButtonTypes.secondary}
          size={ButtonSizes.small}
          ariaLabel={translationService.get('Next page').value}
          disabled={!onNextPage || currentPage === 0 || currentPage >= pageCount || (maxPage !== undefined && maxPage > 0 && currentPage >= maxPage)}
          onClick={() => onNextPage?.(offset)}
        >
          Next
        </Button>
      </div>
    );
  }

  return (
    <>
      <FooterAction
        label={'Back'}
        disabled={disabledBack}
        onClick={() => onPrevPage && onPrevPage(offset)}
        className={classNames(styles.spacer, styles.linkColor, styles.disabled)}
        icon={IconNames.caretRight}
        position={'left'}
      />
      <FooterAction
        label={'Next'}
        disabled={disabledNext}
        onClick={() => onNextPage && onNextPage(offset)}
        className={classNames(styles.linkColor)}
        icon={IconNames.caretLeft}
        position={'right'}
      />
    </>
  );
};
