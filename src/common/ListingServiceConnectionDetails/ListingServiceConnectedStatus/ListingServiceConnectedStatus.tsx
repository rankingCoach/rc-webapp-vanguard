import { Link } from '@vanguard/Link/Link';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { type TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export interface ListingServiceConnectedStatusProps {
  listingUrl?: string;
  viewListingUrlText?: string;
  viewListingUrlTextReplacements?: TextReplacements;
  /** Facebook only: the connected Instagram page, linked below the Facebook page. */
  instagramPageUrl?: string;
  className?: string;
  badgeClassName?: string;
  linksClassName?: string;
}

/** A connected platform's "Connected" status and the links to its page (and Instagram's, for Facebook). */
export const ListingServiceConnectedStatus = (props: ListingServiceConnectedStatusProps) => {
  const {
    listingUrl,
    viewListingUrlText,
    viewListingUrlTextReplacements,
    instagramPageUrl,
    className,
    badgeClassName,
    linksClassName,
  } = props;

  return (
    <div className={className}>
      <span className={badgeClassName} data-testid={'ListingService_Status'}>
        <StatusBadge status={'success'} text={'Connected'} />
      </span>

      <div className={linksClassName}>
        {listingUrl && (
          <Link
            href={listingUrl}
            newTabIcon={true}
            target={'_blank'}
            textTight={true}
            type={TextTypes.textHelp}
            replacements={viewListingUrlTextReplacements}
            testId={'ListingService_ViewLink'}
          >
            {viewListingUrlText}
          </Link>
        )}

        {instagramPageUrl && (
          <Link
            href={instagramPageUrl}
            newTabIcon={true}
            target={'_blank'}
            textTight={true}
            type={TextTypes.textHelp}
            replacements={{ platform: 'Instagram' }}
            testId={'ListingService_ViewInstagramLink'}
          >
            {'View %platform%'}
          </Link>
        )}
      </div>
    </div>
  );
};
