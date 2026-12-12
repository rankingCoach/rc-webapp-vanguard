import React from 'react';
import styles from './AdPreviewExtensions.module.scss';

import { alignItemsStart, dFlex, flexWrap, mr0_5, mr1, mt1 } from '@globalStyles';

import { classNames } from '@helpers/classNames';
import { CallAsset } from '../CallAsset/CallAsset';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Text, FontWeights, TextTypes } from '@vanguard/Text/Text';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import type { AssetsProp } from '../types';

const isHighlighted = (assetProp: string, assetId?: string, highlightedProp?: string, highlightedAssetId?: string) => {
  if (assetProp === highlightedProp && !!highlightedProp && assetId === highlightedAssetId) {
    return styles.highlight;
  }
};

export const CalloutAssets = (props: AssetsProp) => {
  const { assetsList, highlightedProp, highlightedAssetId } = props;
  const calloutAssets = assetsList.filter((a) => a.type === 'callout');

  if (!calloutAssets || !calloutAssets.length) {
    return null;
  }

  return (
    <div className={classNames(dFlex, flexWrap)}>
      {calloutAssets.map((asset, idx: number) => (
        <React.Fragment key={idx}>
          <Text
            type={TextTypes.textHelp}
            fontWeight={FontWeights.medium}
            className={classNames(mt1, isHighlighted('calloutText', asset.id, highlightedProp, highlightedAssetId))}
          >
            {asset.data?.calloutText ?? ''}
          </Text>

          {idx + 1 === calloutAssets.length ? null : (
            <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium} className={classNames(mt1, mr0_5)}>
              .
            </Text>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

export const LocalAsset = ({ address }: { address?: string }) => {
  if (!address) return null;

  return (
    <div className={classNames(dFlex, alignItemsStart, styles.localSection)}>
      <Icon className={classNames(mr1, styles.locationIcon)}>{IconNames.location}</Icon>

      <Text translate={false} type={TextTypes.textHelp} fontWeight={FontWeights.medium}>
        {address}
      </Text>
    </div>
  );
};

export const SitelinkAssets = (props: AssetsProp) => {
  const { assetsList, highlightedProp, highlightedAssetId, mobileView } = props;
  const sitelinkAssets = assetsList.filter((a) => a.type === 'sitelink');

  if (!sitelinkAssets || !sitelinkAssets.length) return null;

  return (
    <div className={classNames(styles.sitelinksSection, mobileView ? styles.mobile : '')}>
      {sitelinkAssets.map((asset, idx: number) => {
        if (asset.data) {
          return (
            <div key={idx} className={styles.sitelinkSection}>
              <div
                className={classNames(
                  styles.sitelinkTextSection,
                  isHighlighted('sitelinkText', asset.id, highlightedProp, highlightedAssetId),
                )}
              >
                {asset.data.sitelinkText}
              </div>

              {!mobileView && (
                <>
                  <div
                    className={classNames(
                      styles.sitelinkDescriptionSection,
                      isHighlighted('sitelinkDescription', asset.id, highlightedProp, highlightedAssetId),
                    )}
                  >
                    {asset.data.sitelinkDescription}
                  </div>
                  <div
                    className={classNames(
                      styles.sitelinkDescription2Section,
                      isHighlighted('sitelinkDescription2', asset.id, highlightedProp, highlightedAssetId),
                    )}
                  >
                    {asset.data.sitelinkDescription2}
                  </div>
                </>
              )}
            </div>
          );
        }
      })}
    </div>
  );
};

export const AdPreviewExtensions = (props: AssetsProp) => {
  const { assetsList, localAddress, mobileView } = props;

  return (
    <ComponentContainer>
      {CalloutAssets(props)}

      {mobileView && <CallAsset assets={props} mobileView={mobileView} />}

      {assetsList.some((asset) => asset.type === 'location') && <LocalAsset address={localAddress} />}

      {SitelinkAssets(props)}
    </ComponentContainer>
  );
};
