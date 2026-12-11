import styles from './PerformanceCardBottom.module.scss';
import { PerformanceCardProps } from '@common/PerformanceCard/PerformanceCard';
import { useFormatDateBasedOnLocale } from '@custom-hooks/use-format-date-based-on-locale';
import { classNames } from '@helpers/classNames';
import React from 'react';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Link } from '@vanguard/Link/Link';
import { Render } from '@vanguard/Render/Render';
import { Text, TextTypes } from '@vanguard/Text/Text';

export const PerformanceCardBottom = (props: PerformanceCardProps) => {
  const { item, insideSurfaceCard = false, isEmailRender = false } = props;
  const {
    creationDate,
    bottomPreviewLinkOnClick,
    bottomPreviewLinkText,
    bottomPreviewLinkTextReplacements,
    bottomStatusText,
  } = item;
  const formatDateBasedOnLocale = useFormatDateBasedOnLocale();

  if (!creationDate && (isEmailRender || !bottomPreviewLinkText) && !bottomStatusText) {
    return null;
  }

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer className={classNames(styles.bottom, insideSurfaceCard && styles.insideSurfaceCard)}>
      <Render if={!isEmailRender && !!bottomPreviewLinkText}>
        <Link
          type={TextTypes.textHelp}
          replacements={bottomPreviewLinkTextReplacements}
          onClick={bottomPreviewLinkOnClick}
        >
          {bottomPreviewLinkText}
        </Link>
      </Render>
      <Render if={!!creationDate}>
        <div className={styles.element}>
          <Text
            color={'--fn-fg-light'}
            textTight={true}
            textWrap={'no-wrap'}
            type={TextTypes.textHelp}
            replacements={{ created_on_date: creationDate }}
          >
            {'Created on'}
          </Text>
          <Text textTight={true} textWrap={'no-wrap'} type={TextTypes.textHelp} translate={false}>
            {creationDate ? formatDateBasedOnLocale(new Date(creationDate), 'date') : ''}
          </Text>
        </div>
      </Render>

      <Render if={!!bottomStatusText}>
        <div className={styles.element}>
          <Text color={'--fn-fg-light'} textTight={true} textWrap={'no-wrap'} type={TextTypes.textHelp}>
            {'Status'}
          </Text>
          <Text textTight={true} textWrap={'no-wrap'} type={TextTypes.textHelp}>
            {bottomStatusText}
          </Text>
        </div>
      </Render>
    </ComponentContainer>
  );
};
