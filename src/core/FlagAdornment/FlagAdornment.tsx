import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import styles from './FlagAdornment.module.scss';
import React from 'react';
import { InputAdornment } from '../../primitives/react/TextField/InputAdornment';

export interface FlagAdornmentProps {
  countryCode: string;
}

export const FlagAdornment = (props: FlagAdornmentProps) => {
  const { countryCode } = props;
  const { SvgIcon, loading, error } = useDynamicImport(`flags/${countryCode}.png`);
  return (
    <InputAdornment position="start" className={styles.adornment}>
      <img src={SvgIcon} width={32} height={24} alt={`${countryCode} flag`} />
    </InputAdornment>
  );
};
