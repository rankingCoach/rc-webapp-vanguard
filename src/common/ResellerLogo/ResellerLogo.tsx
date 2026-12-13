import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import layoutStyles from "./ResellerLogo.module.scss";
import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { TagProps } from '@vanguard/TagList';
import { TagList } from '@vanguard/TagList/TagList';
import React from 'react';

export interface ResellerLogoProps {
  alias?: string;
  className?: string;
  pillsClassName?: string;
  height?: string;
  width?: string;
  pills?: TagProps[];
  type?: 'small' | 'full' | 'product';
  productName?: any[];
}

export const ResellerLogo = (props: ResellerLogoProps) => {
  const { className, pillsClassName, alias, height, width, pills, type = 'full', productName } = props;

  // todo: rewrite this logic using scss variables and backgorund image for logo
  const getLogoPath = () => {
    switch (type) {
      case 'small':
        return `logos/${alias}/logo-small.svg`;
      case 'product':
        if (productName) {
          let logoPath = `logos/${alias}/logo`;
          productName.forEach(($item) => {
            logoPath += `-${$item}`;
          });
          logoPath += '.svg';

          return logoPath;
        } else {
          return `logos/${alias}/logo.svg`;
        }
      case 'full':
        return `logos/${alias}/logo.svg`;
    }
  };
  const finalLogoPath = getLogoPath();
  const { SvgIcon, loading, error } = useDynamicImport(finalLogoPath);

  return (
    <ComponentContainer data-slot={'reseller-logo'} className={classNames(className)}>
      <div style={{ width: width ? width : '100px', height: height ? height : '24px' }}>
        {!loading && <StyledSVG src={SvgIcon} height={height} width={width} />}
      </div>
      {pills && <TagList className={classNames(pillsClassName ?? '', layoutStyles.resellerPills)} variant={'chip'} tags={pills} />}
    </ComponentContainer>
  );
};
