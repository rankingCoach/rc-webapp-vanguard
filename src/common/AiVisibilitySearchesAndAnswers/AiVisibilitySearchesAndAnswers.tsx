import { FlatPageSection } from '@common/FlatPage/FlatPageSection';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Fragment, type ReactNode, useState } from 'react';

import styles from './AiVisibilitySearchesAndAnswers.module.scss';

const QUESTIONS_PER_PAGE = 10;
const COMPACT_QUESTION_COUNT = 2;

export interface AiVisibilitySearchQuestion {
  id?: number | string | null;
  categoryId: string;
}

export interface AiVisibilityQuestionPresentation {
  accordionId: string;
  expanded: boolean;
}

export interface AiVisibilitySearchesAndAnswersProps<Question extends AiVisibilitySearchQuestion> {
  questions: readonly Question[];
  categories: readonly { id: string; title: string }[];
  renderQuestion: (question: Question, presentation: AiVisibilityQuestionPresentation) => ReactNode;
  compact?: boolean;
  paginationLabel?: string;
  onSeeFull?: () => void;
}

export function AiVisibilitySearchesAndAnswers<Question extends AiVisibilitySearchQuestion>({
  questions,
  categories,
  renderQuestion,
  compact = false,
  paginationLabel = translationService.get('Pagination').value,
  onSeeFull,
}: AiVisibilitySearchesAndAnswersProps<Question>) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const filtered = selectedCategory === null ? questions : questions.filter((question) => question.categoryId === selectedCategory);
  const pageCount = Math.ceil(filtered.length / QUESTIONS_PER_PAGE);
  const visiblePage = Math.min(currentPage, Math.max(pageCount, 1));
  const firstQuestion = compact ? 0 : (visiblePage - 1) * QUESTIONS_PER_PAGE;
  const visibleQuestions = compact
    ? questions.slice(0, COMPACT_QUESTION_COUNT)
    : filtered.slice(firstQuestion, firstQuestion + QUESTIONS_PER_PAGE);

  const selectCategory = (categoryId: string | null) => {
    setSelectedCategory(categoryId);
    setCurrentPage(1);
  };

  return (
    <FlatPageSection title="Searches & AI Answers">
      {!compact && (
        <div className={styles.categorySelector}>
          {[{ id: null, title: 'All' }, ...categories].map(({ id, title }) => {
            const selected = id === selectedCategory;
            return (
              <Button
                key={id === null ? 'all' : 'category-' + id}
                type={ButtonTypes.muted}
                size={ButtonSizes.medium}
                rounded
                className={selected ? styles.selectedCategory : undefined}
                pressed={selected}
                onClick={() => selectCategory(id)}
              >
                {title}
              </Button>
            );
          })}
        </div>
      )}

      <div className={styles.questions}>
        {visibleQuestions.map((question, index) => {
          const key = question.id ?? firstQuestion + index;
          return (
            <Fragment key={question.id == null ? 'result-' + key : 'question-' + key}>
              {renderQuestion(question, {
                accordionId: 'AiVisibilitySearchesAndAnswersCard-' + key,
                expanded: firstQuestion === 0 && index === 0,
              })}
            </Fragment>
          );
        })}
      </div>

      {compact && (
        <div className={styles.seeFull}>
          <Button type={ButtonTypes.muted} size={ButtonSizes.medium} rounded icon={IconNames.arrowRight} iconPosition="right" onClick={onSeeFull}>
            See full
          </Button>
        </div>
      )}

      {!compact && pageCount > 1 && (
        <nav className={styles.pages} aria-label={paginationLabel}>
          {Array.from({ length: pageCount }, (_, index) => {
            const page = index + 1;
            const selected = page === visiblePage;
            return (
              <Button
                key={page}
                type={ButtonTypes.muted}
                size={ButtonSizes.small}
                rounded
                className={selected ? styles.selectedPage : undefined}
                pressed={selected}
                onClick={() => setCurrentPage(page)}
              >
                {String(page)}
              </Button>
            );
          })}
        </nav>
      )}
    </FlatPageSection>
  );
}
