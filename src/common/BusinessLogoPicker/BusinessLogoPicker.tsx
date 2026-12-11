import { breakpoints } from '@config/breakpoints';
import { useWindowResize } from '@custom-hooks/use-window.resize';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { LineAlert } from '@vanguard/LineAlert/LineAlert';
import { Modal } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { Render } from '@vanguard/Render/Render';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import styles from './BusinessLogoPicker.module.scss';

/**
 * The host's writing style, read where Vanguard's `Text` reads it (`window.translationsWritingStyle`). rc-webapp's
 * `translationService.get` defaulted to it; Vanguard's needs it passed.
 */
const hostWritingStyle = (): 'personal' | 'impersonal' =>
  (typeof window === 'undefined'
    ? undefined
    : (window as { translationsWritingStyle?: 'personal' | 'impersonal' }).translationsWritingStyle) ?? 'personal';

/** How many logos the grid opens with — a logo collection holds a handful, not a photo library. */
export const BUSINESS_LOGO_PICKER_PAGE_SIZE = 24;

/** Skeleton tiles while the first page loads: two full rows of the three-column grid. */
const BUSINESS_LOGO_PICKER_SKELETON_TILE_COUNT = 6;

/** A logo the grid can actually show: no preview token means no bytes to render, and no logo to pick. */
interface BusinessLogoPickerTile<Logo> {
  logo: Logo;
  previewImageSrc: string;
}

/** The fields of a Media Manager logo the grid reads (rc-webapp: `MediaManagerImage`). */
export type BusinessLogoPickerLogo = { fileId?: string; fileName?: string };

export interface BusinessLogoPickerProps<Logo extends BusinessLogoPickerLogo = BusinessLogoPickerLogo> {
  /** The logos of the current request (rc-webapp: `useMediaLogosListQuery(...).data?.items`). */
  logos?: Logo[];
  /** The tile image for a logo; undefined leaves the logo out (rc-webapp: `mediaImageSrc(logo, "MEDIUM")`). */
  getPreviewImageSrc: (logo: Logo) => string | undefined;
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  /** "Try again" after a failed request. */
  onRetry: () => void;
  /** The request's limit; a full page (`logos.length >= requestedLogoCount`) offers "Show more logos". */
  requestedLogoCount: number;
  /** Raise the limit by {@link BUSINESS_LOGO_PICKER_PAGE_SIZE}. */
  onShowMore: () => void;
  /** Called with the chosen logo. The caller closes this modal and opens the square editor on it. */
  onLogoChosen: (logo: Logo) => void;
  /** Offered in the empty state and under the grid; omitted when the plan has no AI logo generation. */
  onGenerateNewLogo?: () => void;
  close: () => void;
}

/**
 * Pick one logo out of the business's logo collection — the same gallery the Media Manager's Logos tab shows
 * (uploaded AND generated logos in one user-scoped collection). Single-pick: choosing a tile hands it straight
 * back and closes, because the next step is the square editor, where the real decisions are made.
 *
 * A compact chooser dialog, deliberately NOT a gallery experience: fixed 720px width above tablet, fullscreen
 * below it (the same two-state split the editor and the logo generator use, at the same breakpoint). The intro
 * line sets the expectation that a second (editor) step follows, so the click on a tile never feels like it
 * already committed the logo.
 *
 * Every tile wears the app's shared choice surface (`media-option-surface`, the same one the logo generator's
 * option tiles use), so picking a logo here feels like picking an option anywhere else. The Media Manager wire
 * carries no file name today (`getMediaCardTitle`), so a tile is identified by the logo itself; the name still
 * rides the img `alt`, which is what a screen reader and a broken image fall back to.
 *
 * "Show more logos" asks the host to raise the request's own limit rather than accumulating pages: rc-webapp's
 * `useMediaLogosListQuery` replaces its data per request, and a bigger single page is both simpler and cheap at this
 * collection's size.
 */
export const BusinessLogoPicker = <Logo extends BusinessLogoPickerLogo>(props: BusinessLogoPickerProps<Logo>) => {
  const {
    logos,
    getPreviewImageSrc,
    isLoading,
    isFetching,
    isError,
    onRetry,
    requestedLogoCount,
    onShowMore,
    onLogoChosen,
    onGenerateNewLogo,
    close,
  } = props;

  // A logo without a preview token would render as a broken tile that only fails once it is clicked, so it
  // is left out of the grid entirely.
  const tiles: BusinessLogoPickerTile<Logo>[] = (logos ?? []).flatMap((logo) => {
    const previewImageSrc = getPreviewImageSrc(logo);
    return previewImageSrc ? [{ logo, previewImageSrc }] : [];
  });
  // A full page came back, so the collection may hold more than was asked for.
  const mayHaveMoreLogos = (logos?.length ?? 0) >= requestedLogoCount;
  // Two states, no middle one: the windowed 720px panel above 1025px, fullscreen below it — the width at
  // which three tile columns stop fitting and the grid drops to two.
  const isFullscreen = useWindowResize() < breakpoints.tablet;
  const hasFooterActions = mayHaveMoreLogos || !!onGenerateNewLogo;

  return (
    <Modal width={'720px'} fullscreen={isFullscreen} onClose={close}>
      <ModalHeader>
        <Text type={TextTypes.textCaption} fontWeight={FontWeights.medium} className={styles.modalTitle}>
          {'Choose from your logos'}
        </Text>
      </ModalHeader>
      <ModalBody className={styles.modalBody}>
        <div className={styles.content}>
          <div className={styles.intro}>
            <Text type={TextTypes.textHelp}>{'Pick a logo. You will adjust how it fits in the next step.'}</Text>
          </div>

          <Render if={isLoading}>
            <div className={styles.grid}>
              {Array.from({ length: BUSINESS_LOGO_PICKER_SKELETON_TILE_COUNT }).map((_placeholder, tileIndex) => (
                <div key={tileIndex} className={styles.skeletonTile}>
                  <Skeleton type={SkeletonTypes.fill} />
                </div>
              ))}
            </div>
          </Render>

          {/* A failed request must never read as "you own no logos" — that would send the customer off to
              upload a logo they already have. */}
          <Render if={!isLoading && isError}>
            <div className={styles.state}>
              <div className={styles.stateAlert}>
                <LineAlert type={'danger'}>{'Could not load your logos.'}</LineAlert>
              </div>
              <Button
                type={ButtonTypes.muted}
                size={ButtonSizes.extraLarge}
                icon={IconNames.refresh}
                iconPosition={'left'}
                onClick={onRetry}
              >
                {'Try again'}
              </Button>
            </div>
          </Render>

          <Render if={!isLoading && !isError && tiles.length === 0}>
            <div className={styles.state}>
              <div className={styles.stateIcon}>
                <Icon forceSize={28} color={'var(--p500)'}>
                  {IconNames.image}
                </Icon>
              </div>
              {/* Two variants, because the generator is gated: promising "generate one now" under a plan
                  that renders no generate button sends the customer looking for a control that is not there. */}
              <Text type={TextTypes.text} className={styles.stateMessage}>
                {onGenerateNewLogo
                  ? 'You have no logos yet. Upload one in the Media Library, or generate one now.'
                  : 'You have no logos yet. Upload one in the Media Library.'}
              </Text>
              <Render if={!!onGenerateNewLogo}>
                <Button
                  size={ButtonSizes.extraLarge}
                  type={ButtonTypes.primary}
                  icon={IconNames.ai}
                  iconPosition={'left'}
                  onClick={onGenerateNewLogo}
                >
                  {'Generate a new logo'}
                </Button>
              </Render>
            </div>
          </Render>

          <Render if={!isLoading && !isError && tiles.length > 0}>
            <>
              {/* The one scrollport in the dialog: a collection of two dozen logos is eight tile rows tall,
                  which ran the centered panel off both edges of the screen and put the footer — and the
                  modal's own ✕ — out of reach. */}
              <div className={styles.gridScroll}>
                <div className={styles.grid} data-testid={'businessLogoPickerGrid'}>
                  {tiles.map(({ logo, previewImageSrc }) => (
                    <button
                      key={logo.fileId}
                      type={'button'}
                      className={styles.tile}
                      aria-label={
                        translationService.get('Use this logo', undefined, undefined, hostWritingStyle()).value
                      }
                      onClick={() => onLogoChosen(logo)}
                    >
                      {/* The file name is what tells one tile from another, for a screen reader and on a
                          broken image alike — the button's own label is the same on every tile. */}
                      <img className={styles.image} src={previewImageSrc} alt={logo.fileName ?? ''} />
                    </button>
                  ))}
                </div>
              </div>
              <Render if={hasFooterActions}>
                <div className={styles.footer}>
                  <Render if={!!onGenerateNewLogo}>
                    <Button
                      type={ButtonTypes.muted}
                      size={ButtonSizes.extraLarge}
                      icon={IconNames.ai}
                      iconPosition={'left'}
                      onClick={onGenerateNewLogo}
                    >
                      {'Generate a new logo'}
                    </Button>
                  </Render>
                  <Render if={mayHaveMoreLogos}>
                    <div className={styles.showMoreAction}>
                      <Button
                        type={ButtonTypes.muted}
                        disabled={isFetching}
                        testId={'showMoreLogos'}
                        onClick={onShowMore}
                      >
                        {isFetching ? 'Loading...' : 'Show more logos'}
                      </Button>
                    </div>
                  </Render>
                </div>
              </Render>
            </>
          </Render>
        </div>
      </ModalBody>
    </Modal>
  );
};
