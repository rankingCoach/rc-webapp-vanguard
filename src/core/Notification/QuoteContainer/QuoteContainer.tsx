import './QuouteContainer.scss';

import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import styles from './QuoteContainer.module.scss';
import React, { ReactNode } from 'react';

import { classNames } from '../../../helpers/classNames';
import { StyledSVG } from '../../StyledSVG/StyledSVG';

interface Props {
  children: ReactNode;
}

export const QuoteContainer = (props: Props) => {
  const { children } = props;

  const { SvgIcon, loading, error } = useDynamicImport('QuoteMarks.svg');

  return (
    <div>
      <div data-slot={'notification-quote'} className="quote-container">
        <div data-slot={'notification-quote-content'} className={styles.content}>{children}</div>
        <div data-slot={'notification-quote-marks'} className="quote-marks">
          <SvgIcon />
          <StyledSVG src={SvgIcon} />
        </div>
      </div>
    </div>
  );
};
