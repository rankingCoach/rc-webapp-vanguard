import { translationService } from '@services/translation.service';
import { useTableRendering } from '../../table-rendering';
import styles from './FooterPagination.module.scss';

// Its own module, apart from FooterPagination, so the WordPress entry exports it without Table and its lazy TableBody.
export interface TablePageSummaryProps {
  currentPage: number;
  pageCount: number;
}

export const TablePageSummary = ({ currentPage, pageCount }: TablePageSummaryProps) => {
  const modern = useTableRendering() === 'modern';
  return pageCount > 0 ? (
    <span data-vg-table-rendering={modern ? 'modern' : undefined} className={styles.pageSummary} aria-live="polite">
      {translationService.get('Page %page% of %total%', { page: currentPage, total: pageCount }).value}
    </span>
  ) : null;
};
