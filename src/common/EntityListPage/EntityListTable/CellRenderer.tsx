import styles from './EntityListTable.module.scss';
import { classNames } from '@helpers/classNames';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import type { ColumnDef } from '../types';
import { getDefaultAlign } from '../utils';

type CellRendererProps<TItem> = {
  item: TItem;
  column: ColumnDef<TItem>;
};

const getAlignClass = (align: 'left' | 'center' | 'right'): string => {
  if (align === 'right') return styles.alignRight;
  if (align === 'center') return styles.alignCenter;
  return '';
};

export const CellRenderer = <TItem,>(props: CellRendererProps<TItem>) => {
  const { item, column } = props;

  const value = column.accessor ? column.accessor(item) : (item as Record<string, unknown>)[column.key];

  const type = column.type ?? 'string';
  const align = column.align ?? getDefaultAlign(type);
  const alignClass = getAlignClass(align);

  switch (type) {
    case 'number':
      return (
        <div className={classNames(styles.cellNum, alignClass, column.className)}>
          <Text type={TextTypes.textHelp} translate={false}>
            {value != null ? String(value) : '—'}
          </Text>
        </div>
      );

    case 'currency': {
      const formatted =
        value != null
          ? new Intl.NumberFormat(undefined, {
              style: 'currency',
              currency: column.currencyCode ?? 'EUR',
            }).format(Number(value))
          : '—';
      return (
        <div className={classNames(styles.cellNum, alignClass, column.className)}>
          <Text type={TextTypes.textHelp} translate={false}>
            {formatted}
          </Text>
        </div>
      );
    }

    case 'boolean':
      return (
        <div className={classNames(styles.cellFlex, alignClass, column.className)}>
          {value ? (
            <Icon color={'var(--s500)'}>{IconNames.check}</Icon>
          ) : (
            <Icon color={'var(--fn-fg-light)'}>{IconNames.close}</Icon>
          )}
        </div>
      );

    case 'image': {
      const size = column.imageSize ?? { width: 40, height: 40 };
      return (
        <div className={classNames(styles.cellImage, alignClass, column.className)}>
          {value ? (
            <img src={String(value)} alt="" loading="lazy" decoding="async" width={size.width} height={size.height} />
          ) : (
            <div className={styles.imageFallback} style={{ width: size.width, height: size.height }} />
          )}
        </div>
      );
    }

    case 'date': {
      const dateFormatOptions: Intl.DateTimeFormatOptions = column.dateFormat ?? {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      };
      const formatted = value
        ? new Intl.DateTimeFormat(undefined, dateFormatOptions).format(new Date(String(value)))
        : '—';
      return (
        <div className={classNames(styles.cellMuted, alignClass, column.className)}>
          <Text type={TextTypes.textHelp} translate={false}>
            {formatted}
          </Text>
        </div>
      );
    }

    case 'custom':
      return (
        <div className={classNames(alignClass, column.className)}>{column.render ? column.render(item) : '—'}</div>
      );

    case 'actions':
      return (
        // Stop propagation so the row menu / action buttons don't also trigger a row click.
        <div
          className={classNames(styles.actionsCell, styles.stickyRight, column.className)}
          onClick={(event) => event.stopPropagation()}
        >
          {column.render ? column.render(item) : null}
        </div>
      );

    case 'string':
    default:
      return (
        <div className={classNames(styles.cellTruncate, alignClass, column.className)}>
          <Text type={TextTypes.textHelp} translate={false} ellipsis>
            {value != null ? String(value) : '—'}
          </Text>
        </div>
      );
  }
};
