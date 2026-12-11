import styles from './SectionHeader.module.scss';
import { classNames } from '@helpers/classNames';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export type SectionHeaderAlignment = 'left' | 'center';

export type SectionHeaderProps = {
  title: string;
  subtitle?: string;
  badge?: string;

  titleType?: TextTypes;
  titleColor?: string;
  subtitleColor?: string;
  subtitleType?: TextTypes;

  badgeVariant?: 'primary' | 'info';
  badgeReplacements?: TextReplacements;

  alignment?: SectionHeaderAlignment;

  children?: React.ReactNode;
};

export const SectionHeader = (props: SectionHeaderProps) => {
  const {
    title,
    subtitle,
    badge,
    titleType = TextTypes.heading2,
    titleColor = 'var(--fn-fg)',
    subtitleColor = 'var(--fn-fg-light)',
    subtitleType = TextTypes.textIntro,
    badgeVariant = 'info',
    badgeReplacements,
    alignment = 'center',
    children,
  } = props;

  const textAlign = alignment === 'left' ? 'left' : 'center';

  return (
    <div className={classNames(styles.sectionHeader, alignment === 'left' && styles.alignLeft)}>
      {badge && (
        <Text
          type={TextTypes.textHelp}
          fontWeight={FontWeights.medium}
          className={classNames(styles.badge, badgeVariant === 'primary' ? styles.primaryBadge : styles.infoBadge)}
          replacements={badgeReplacements}
        >
          {badge}
        </Text>
      )}
      <Text
        fontWeight={FontWeights.bold}
        type={titleType}
        textAlign={textAlign}
        color={titleColor}
        wordBreak={'break-word'}
      >
        {title}
      </Text>
      {subtitle && (
        <Text type={subtitleType} fontWeight={FontWeights.regular} textAlign={textAlign} color={subtitleColor}>
          {subtitle}
        </Text>
      )}
      {children}
    </div>
  );
};
