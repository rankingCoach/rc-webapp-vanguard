import styles from './FooterPagination.module.scss';
import { translationService } from '@services/translation.service';

// Its own module, apart from FooterPagination, so the WordPress entry exports it without Table and its lazy TableBody.
export interface TablePageSummaryProps {
  currentPage: number;
  pageCount: number;
}

export const TablePageSummary = ({ currentPage, pageCount }: TablePageSummaryProps) =>
  pageCount > 0 ? (
    <span className={styles.pageSummary} aria-live="polite">
      {translationService.get('Page %page% of %total%', { page: currentPage, total: pageCount }).value}
    </span>
  ) : null;
