import { Avatar } from '@vanguard/Avatar/Avatar';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Popover } from '@vanguard/Popover/Popover';
import { Render } from '@vanguard/Render/Render';
import { Text, TextTypes } from '@vanguard/Text/Text';
import styles from './DirectoriesExtendedNetwork.module.scss';
import { classNames } from '@helpers/classNames';
import { dInlineBlock, ml1_5, mt2 } from '@globalStyles';
import type { NetworkPartners } from './types';

export interface DirectoriesExtendedNetworkProps {
  partners: readonly NetworkPartners[];
  onOpen?: () => void;
}

export const DirectoriesExtendedNetwork = (props: DirectoriesExtendedNetworkProps) => {
  const { partners: allPartners, onOpen } = props;
  if (allPartners.length === 0) return null;

  const partners = allPartners.slice(0, 3);
  const extraPartners = allPartners.length - partners.length;

  return (
    <ComponentContainer className={mt2}>
      <Popover wrapChildren={false} message={'This directory shares your profile with a network'}>
        <div className={classNames(dInlineBlock)}>
          <div
            role={onOpen ? 'button' : undefined}
            tabIndex={onOpen ? 0 : undefined}
            aria-label={onOpen ? 'View extended network' : undefined}
            onClick={onOpen}
            onKeyDown={(event) => {
              if (onOpen && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                onOpen();
              }
            }}
            className={styles.container}
          >
            {partners.map((partner) => {
              return (
                <span key={partner.alias} className={styles.element}>
                  <Avatar noHover={true} size={'small'} icon={partner.icon} name={partner.name} />
                </span>
              );
            })}

            <Render if={extraPartners > 0}>
              <span className={styles.element}>
                <Avatar noHover={true} size={'small'} fullName={`+${extraPartners}`} bgColor={'--n400'} />
              </span>
            </Render>

            <span className={ml1_5}>
              <Text textTight={true} type={TextTypes.textHelp}>
                View extended network
              </Text>
            </span>
          </div>
        </div>
      </Popover>
    </ComponentContainer>
  );
};
