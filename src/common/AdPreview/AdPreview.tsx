import styles from './AdPreview.module.scss';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { classNames } from '@helpers/classNames';
import type { AdProp, AssetsProp } from './types';
import { AdPreviewExtensions } from './AdPreviewExtensions/AdPreviewExtensions';
import { AdPreviewTitle } from './AdPreviewTitle/AdPreviewTitle';
import { CallAsset } from './CallAsset/CallAsset';

export interface AdPreviewProps {
  adProps: AdProp;
  isBordered?: boolean;
  assetsProps?: AssetsProp;
  mobileView?: boolean;
}

export const AdPreview = (props: AdPreviewProps) => {
  const { adProps, assetsProps, isBordered, mobileView = false } = props;
  const { headline1, headline2, headline3, description1, description2, path1, path2, domain, highlightedProp } =
    adProps;

  const isHighlighted = (
    name: keyof Omit<AdProp, 'highlightedProp'>,
    highlightedName: keyof Omit<AdProp, 'highlightedProp'> | undefined,
  ) => {
    if (name === highlightedName) {
      return styles.highlight;
    }
  };

  return (
    <ComponentContainer
      testId={'ad-preview-component'}
      className={isBordered ? classNames(styles.container, styles.bordered) : classNames(styles.container)}
    >
      <div className={styles.urlSection}>
        <div className={styles.advertiserLine}>
          <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold}>
            Ad
          </Text>
          <Text
            type={TextTypes.textHelp}
            fontWeight={FontWeights.bold}
            className={styles.advertiserSeparator}
            translate={false}
          >
            {' '}
            ·{' '}
          </Text>
        </div>
        <Text type={TextTypes.textHelp} fontWeight={FontWeights.regular} translate={false} ellipsis={true}>
          {domain}
        </Text>

        {path1 ? (
          <Text
            type={TextTypes.textHelp}
            fontWeight={FontWeights.regular}
            translate={false}
            className={classNames(isHighlighted('path1', highlightedProp), styles.displayPath)}
            ellipsis={true}
          >
            {' '}
            › {path1}
          </Text>
        ) : (
          ''
        )}
        {path2 ? (
          <Text
            type={TextTypes.textHelp}
            fontWeight={FontWeights.regular}
            translate={false}
            className={classNames(isHighlighted('path2', highlightedProp), styles.displayPath)}
            ellipsis={true}
          >
            {' '}
            › {path2}
          </Text>
        ) : (
          ''
        )}

        {!mobileView && (
          <div className={styles.callAssets}>
            <CallAsset assets={assetsProps} />
          </div>
        )}
      </div>

      <AdPreviewTitle
        className={styles.titleSection}
        highlightClassName={styles.highlight}
        headlines={[
          { slot: 'headline1', text: headline1, isHighlighted: highlightedProp === 'headline1' },
          { slot: 'headline2', text: headline2, isHighlighted: highlightedProp === 'headline2' },
          { slot: 'headline3', text: headline3, isHighlighted: highlightedProp === 'headline3' },
        ]}
      />

      <div className={styles.descriptionBlock} style={{ textAlign: 'left' }}>
        <div className={isHighlighted('description1', highlightedProp)}>
          <Text
            type={TextTypes.textHelp}
            fontWeight={FontWeights.regular}
            className={styles.descriptionText}
            translate={false}
            textAlign="left"
            ellipsis={true}
            textWrap="wrap"
          >
            {description1}
          </Text>
        </div>
        <div className={isHighlighted('description2', highlightedProp)}>
          <Text
            type={TextTypes.textHelp}
            fontWeight={FontWeights.regular}
            className={styles.descriptionText}
            translate={false}
            textAlign="left"
            ellipsis={true}
            textWrap="wrap"
          >
            {description2}
          </Text>
        </div>
      </div>

      {assetsProps && <AdPreviewExtensions {...assetsProps} mobileView={mobileView}></AdPreviewExtensions>}
    </ComponentContainer>
  );
};
