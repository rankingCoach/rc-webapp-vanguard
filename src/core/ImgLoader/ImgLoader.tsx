import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import styles from './ImgLoader.module.scss';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export interface ImgLoaderProps {
  title?: string;
  description?: string;
  replacements?: TextReplacements;
}

export const ImgLoader = (props: ImgLoaderProps) => {
  const { title, description, replacements } = props;
  const { SvgIcon, loading, error } = useDynamicImport('gifs/loading.gif');
  return (
    <ComponentContainer data-slot="img-loader-container">
      <div data-slot="img-loader" className={styles.loader}>
        <img data-slot="img-loader-image" style={{ width: 200, height: 200 }} src={SvgIcon} />

        <Text
          testId={'title'}
          replacements={replacements}
          type={TextTypes.textIntro}
          fontWeight={FontWeights.bold}
          translate={false}
        >
          {title}
        </Text>

        <Text testId={'description'} replacements={replacements} translate={false}>
          {description}
        </Text>
      </div>
    </ComponentContainer>
  );
};
