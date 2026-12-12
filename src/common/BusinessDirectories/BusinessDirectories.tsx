import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Link } from '@vanguard/Link/Link';
import { Render } from '@vanguard/Render/Render';
import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import styles from './BusinessDirectories.module.scss';

export interface BusinessDirectoriesProps {
  loaded: boolean;
  isConnected: boolean;
  isFullyOperational: boolean;
  dataSource: 'checker' | 'listingService';
  canPublish: boolean;
  canManageOnlinePresence?: boolean;
  checkerStats: { total: number; listed: number; notListed: number; incomplete: number };
  directoriesStats: { total: number; noAccess: number; publishing: number; published: number };
  onViewListings?: () => void;
}

export const BusinessDirectories = (props: BusinessDirectoriesProps) => {
  const { loaded, isConnected, isFullyOperational } = props;

  if (!loaded) {
    return <LoadingState />;
  }

  if (!isFullyOperational) {
    return null;
  }

  if (!isConnected) {
    return <ListingChecker {...props} />;
  }

  return <ListingService {...props} />;
};

export type ListingCheckerContentProps = {
  total: number;
  listed: number;
  notListed: number;
  incomplete: number;
  inlineCountAndLegend?: boolean;
};

export const ListingCheckerContent = ({
  total,
  notListed,
  incomplete,
  listed,
  inlineCountAndLegend = false,
}: ListingCheckerContentProps) => {
  const safeTotal = Math.max(total, 1);
  const bar = (
    <div className={styles.bar}>
      {(notListed * 100) / safeTotal > 0 && (
        <span
          className={styles.item}
          style={{ width: ((notListed * 100) / safeTotal).toFixed() + '%', background: 'var(--e400, var(--business-directories-not-listed))' }}
        />
      )}
      {(incomplete * 100) / safeTotal > 0 && (
        <span
          className={styles.item}
          style={{ width: ((incomplete * 100) / safeTotal).toFixed() + '%', background: 'var(--w400, var(--business-directories-incomplete))' }}
        />
      )}
      {(listed * 100) / safeTotal > 0 && (
        <span
          className={styles.item}
          style={{ width: ((listed * 100) / safeTotal).toFixed() + '%', background: 'var(--s400, var(--business-directories-listed))' }}
        />
      )}
    </div>
  );

  const notFoundLabel = (
    <div className={styles.legendItem}>
      <span className={styles.circle} style={{ background: 'var(--e400, var(--business-directories-not-listed))' }} />
      <Text
        fontWeight={FontWeights.bold}
        textTight={true}
        replacements={{ percentage: ((notListed * 100) / safeTotal).toFixed() + '%' }}
      >
        {'Not found in %percentage% of directories'}
      </Text>
    </div>
  );

  const countItem = (
    <div className={styles.topItem}>
      <Text type={TextTypes.heading3} fontWeight={FontWeights.medium} translate={false}>
        {notListed}
      </Text>
      <Text type={TextTypes.heading3} fontWeight={FontWeights.medium} translate={false} color={'--fn-fg-light'}>
        {'/' + total}
      </Text>
      <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium} color={'--fn-fg-light'}>
        {'directories'}
      </Text>
    </div>
  );

  const legendItems = (
    <>
      <div className={styles.legendItem}>
        <span className={styles.circle} style={{ background: 'var(--w400, var(--business-directories-incomplete))' }} />
        <Text type={TextTypes.textHelp} textTight={true}>
          {'Incomplete'}
        </Text>
        <Text type={TextTypes.textHelp} textTight={true} translate={false} color={'--fn-fg-light'}>
          {incomplete + ' (' + ((incomplete * 100) / safeTotal).toFixed() + '%)'}
        </Text>
      </div>

      <div className={styles.legendItem}>
        <span className={styles.circle} style={{ background: 'var(--s400, var(--business-directories-listed))' }} />
        <Text type={TextTypes.textHelp} textTight={true}>
          {'Listed'}
        </Text>
        <Text type={TextTypes.textHelp} textTight={true} translate={false} color={'--fn-fg-light'}>
          {listed + ' (' + ((listed * 100) / safeTotal).toFixed() + '%)'}
        </Text>
      </div>
    </>
  );

  if (inlineCountAndLegend) {
    return (
      <div className={styles.barWithLegend}>
        {bar}
        <div className={styles.inlineGrid}>
          <div className={styles.legendItem}>
            <span className={styles.circle} style={{ background: 'var(--e400, var(--business-directories-not-listed))' }} />
            <Text
              type={TextTypes.textHelp}
              fontWeight={FontWeights.bold}
              textTight={true}
              replacements={{ percentage: ((notListed * 100) / safeTotal).toFixed() + '%' }}
            >
              {'Not found in %percentage% of directories'}
            </Text>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.circle} style={{ background: 'var(--w400, var(--business-directories-incomplete))' }} />
            <Text type={TextTypes.textHelp} textTight={true}>
              {'Incomplete'}
            </Text>
            <Text type={TextTypes.textHelp} textTight={true} translate={false} color={'--fn-fg-light'}>
              {incomplete + ' (' + ((incomplete * 100) / safeTotal).toFixed() + '%)'}
            </Text>
          </div>
          <div className={styles.topItem}>
            <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} translate={false}>
              {notListed}
            </Text>
            <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} translate={false} color={'--fn-fg-lightest'}>
              {'/' + total}
            </Text>
            <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium} color={'--fn-fg-lightest'}>
              {'directories'}
            </Text>
          </div>
          <div className={styles.legendItem}>
            <span className={styles.circle} style={{ background: 'var(--s400, var(--business-directories-listed))' }} />
            <Text type={TextTypes.textHelp} textTight={true}>
              {'Listed'}
            </Text>
            <Text type={TextTypes.textHelp} textTight={true} translate={false} color={'--fn-fg-light'}>
              {listed + ' (' + ((listed * 100) / safeTotal).toFixed() + '%)'}
            </Text>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={styles.barWithLegend}>
        {bar}
        <div className={styles.topLegend}>
          {notFoundLabel}
          {countItem}
        </div>
      </div>
      <div className={styles.legend}>{legendItems}</div>
    </>
  );
};

const ListingChecker = (props: BusinessDirectoriesProps) => {
  const { checkerStats, canManageOnlinePresence } = props;
  const { total, listed, notListed, incomplete } = checkerStats;

  if (total === 0) {
    return null;
  }

  return (
    <ComponentContainer className={styles.container}>
      <ListingCheckerContent total={total} listed={listed} notListed={notListed} incomplete={incomplete} />
      <Render if={canManageOnlinePresence}>
        <CTA {...props} />
      </Render>
    </ComponentContainer>
  );
};

const ListingService = (props: BusinessDirectoriesProps) => {
  const { directoriesStats } = props;
  const { total, noAccess, publishing, published } = directoriesStats;

  if (total === 0) {
    return null;
  }

  return (
    <ComponentContainer className={styles.container}>
      <div className={styles.bar}>
        <span
          className={styles.item}
          style={{ width: ((published * 100) / total).toFixed() + '%', background: 'var(--s400, var(--business-directories-listed))' }}
        />
        <span
          className={styles.item}
          style={{ width: ((publishing * 100) / total).toFixed() + '%', background: 'var(--w400, var(--business-directories-incomplete))' }}
        />
        <span
          className={styles.item}
          style={{ width: ((noAccess * 100) / total).toFixed() + '%', background: 'var(--e400, var(--business-directories-not-listed))' }}
        />
      </div>

      <div className={styles.legend}>
        <div className={styles.legendItem}>
          <span className={styles.circle} style={{ background: 'var(--s400, var(--business-directories-listed))' }} />
          <Text type={TextTypes.textHelp} textTight={true}>
            {'Published'}
          </Text>
          <Text type={TextTypes.textHelp} textTight={true} translate={false} color={'--fn-fg-light'}>
            {published + '/' + ((published * 100) / total).toFixed() + '%'}
          </Text>
        </div>

        <div className={styles.legendItem}>
          <span className={styles.circle} style={{ background: 'var(--w400, var(--business-directories-incomplete))' }} />
          <Text type={TextTypes.textHelp} textTight={true}>
            {'Publishing'}
          </Text>
          <Text type={TextTypes.textHelp} textTight={true} translate={false} color={'--fn-fg-light'}>
            {publishing + '/' + ((publishing * 100) / total).toFixed() + '%'}
          </Text>
        </div>

        <div className={styles.legendItem}>
          <span className={styles.circle} style={{ background: 'var(--e400, var(--business-directories-not-listed))' }} />
          <Text type={TextTypes.textHelp} textTight={true}>
            {'No access'}
          </Text>
          <Text type={TextTypes.textHelp} textTight={true} translate={false} color={'--fn-fg-light'}>
            {noAccess + '/' + ((noAccess * 100) / total).toFixed() + '%'}
          </Text>
        </div>
      </div>

      <CTA {...props} />
    </ComponentContainer>
  );
};

const CTA = (props: BusinessDirectoriesProps) => {
  const { dataSource, canPublish, onViewListings } = props;
  if (!onViewListings) return null;

  if (dataSource === 'checker') {
    if (!canPublish) {
      return (
        <Button
          testId={'DirectoriesStatus-BusinessDirectories-CTA'}
          type={ButtonTypes.muted}
          size={ButtonSizes.extraLarge}
          textWrap={'no-wrap'}
          onClick={onViewListings}
        >
          {'See details'}
        </Button>
      );
    }

    return (
      <Link fontWeight={FontWeights.bold} color={'--fn-fg-cta'} onClick={onViewListings} newTabIcon={false}>
        {'Finalise profile and publish now!'}
      </Link>
    );
  }

  return (
    <Button
      testId={'DirectoriesStatus-BusinessDirectories-CTA'}
      type={ButtonTypes.muted}
      size={ButtonSizes.extraLarge}
      textWrap={'no-wrap'}
      onClick={onViewListings}
    >
      {'See details'}
    </Button>
  );
};

const LoadingState = () => {
  return (
    <ComponentContainer className={styles.container}>
      <Skeleton height={12} width={'100%'} color={'dark'} />
      <Skeleton height={72} width={'80%'} />
      <Skeleton height={44} width={'40%'} />
      <Skeleton height={48} width={136} color={'dark'} />
    </ComponentContainer>
  );
};
