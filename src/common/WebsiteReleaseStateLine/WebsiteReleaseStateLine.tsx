import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { describeWebsiteReleaseState, type WebsiteReleaseState } from './website-release-state';
import styles from "./WebsiteReleaseStateLine.module.scss";

export interface WebsiteReleaseStateLineProps {
  release: WebsiteReleaseState;
  /** Opens the preview URL. Omitted → no Preview action. */
  onPreview?: () => void;
  /** Opens the live URL. Omitted → no View-live action. */
  onViewLive?: () => void;
  /** Starts the publish (the caller confirms). Omitted → no Publish action. */
  onPublish?: () => void;
  isPublishing?: boolean;
  /** Builds the preview for changes not in it yet (`headUnbuilt`). Omitted → the line only says so. */
  onBuildPreview?: () => void;
  isBuildingPreview?: boolean;
  /** The last publish refusal / failure, shown under the line. */
  publishError?: string | null;
  /** Compact = one row for the editor canvas band; default = the website card's block. */
  compact?: boolean;
  /** The button type of the two primary actions, Build preview and Publish: `shimmer` inside Ado, `primary` elsewhere. */
  primaryButtonType?: ButtonTypes.primary | ButtonTypes.shimmer;
}

type BadgeStatus = "success" | "info" | "warning" | "neutral" | "publishing";

/**
 * The badge says whether the WEBSITE or only the NEW VERSION is not online — "not published" alone left the customer
 * guessing which of the two was meant (owner review 2026-09-17).
 */
const badgeFor = (release: WebsiteReleaseState): { status: BadgeStatus; text: string } => {
  const hasLive = release.liveUrl !== null;
  switch (release.kind) {
    case "building":
      return { status: "publishing", text: hasLive ? "New version being built" : "Being built" };
    case "notBuilt":
      return { status: "neutral", text: hasLive ? "Online, nothing new built" : "Nothing built yet" };
    case "headUnbuilt":
      return { status: "warning", text: "Changes not in the preview yet" };
    case "previewOnly":
      return hasLive
        ? { status: "warning", text: "New version not online yet" }
        : { status: "info", text: "Website not online yet" };
    case "previewAhead":
      return { status: "warning", text: "New version not online yet" };
    case "liveUpToDate":
      return { status: "success", text: "Online, up to date" };
    default:
      return { status: "neutral", text: "" };
  }
};

/**
 * The customer's one-line answer to "what is online, what is only a preview" (plan
 * `website-theme-logo-and-publish-customer-experience.md` §9.1 phase 1) with the actions that follow from it:
 * Preview, View live site, Publish. Shared by the website card and the editor canvas band; pure presentation.
 */
export const WebsiteReleaseStateLine = (props: WebsiteReleaseStateLineProps) => {
  const {
    release,
    onPreview,
    onViewLive,
    onPublish,
    isPublishing = false,
    publishError = null,
    onBuildPreview,
    isBuildingPreview = false,
    compact = false,
    primaryButtonType = ButtonTypes.primary,
  } = props;
  const badge = badgeFor(release);
  const showPreview = onPreview !== undefined && release.previewUrl !== null && release.kind !== "notBuilt";
  const showViewLive = onViewLive !== undefined && release.liveUrl !== null;
  const showPublish = onPublish !== undefined && release.canPublish;
  const showBuildPreview = onBuildPreview !== undefined && release.kind === "headUnbuilt";

  return (
    <div className={classNames(styles.line, compact && styles.compact)} data-testid="website-release-state">
      <div className={styles.status}>
        <StatusBadge status={badge.status} text={badge.text} variant="small" />
        <Text type={TextTypes.textHelp} color="var(--fn-fg-light, var(--website-release-muted-ink))">
          {describeWebsiteReleaseState(release)}
        </Text>
      </div>
      {showPreview || showViewLive || showPublish || showBuildPreview ? (
        <div className={styles.actions}>
          {showBuildPreview ? (
            <Button
              type={primaryButtonType}
              size={compact ? ButtonSizes.medium : ButtonSizes.extraLarge}
              icon={IconNames.refresh}
              iconPosition="left"
              onClick={onBuildPreview}
              isLoading={isBuildingPreview}
              disabled={isBuildingPreview}
              testId="website-release-build-preview"
            >
              Build preview
            </Button>
          ) : null}
          {showPreview ? (
            <Button
              type={ButtonTypes.default}
              size={compact ? ButtonSizes.medium : ButtonSizes.extraLarge}
              icon={IconNames.newTab}
              iconPosition="left"
              onClick={onPreview}
              testId="website-release-preview"
            >
              Preview
            </Button>
          ) : null}
          {showViewLive ? (
            <Button
              type={ButtonTypes.default}
              size={compact ? ButtonSizes.medium : ButtonSizes.extraLarge}
              icon={IconNames.newTab}
              iconPosition="left"
              onClick={onViewLive}
              testId="website-release-view-live"
            >
              View live site
            </Button>
          ) : null}
          {showPublish ? (
            <Button
              type={primaryButtonType}
              size={compact ? ButtonSizes.medium : ButtonSizes.extraLarge}
              onClick={onPublish}
              isLoading={isPublishing}
              disabled={isPublishing}
              testId="website-release-publish"
            >
              Publish
            </Button>
          ) : null}
        </div>
      ) : null}
      {publishError ? (
        <Text type={TextTypes.textHelp} color="var(--e500, var(--website-release-error-ink))" translate={false}>
          {publishError}
        </Text>
      ) : null}
      {release.kind !== "notBuilt" && !release.publishAllowed && release.kind !== "liveUpToDate" ? (
        <Text type={TextTypes.textHelp} color="var(--fn-fg-lightest, var(--website-release-muted-ink))">
          Publishing is not included in your plan yet.
        </Text>
      ) : null}
    </div>
  );
};
