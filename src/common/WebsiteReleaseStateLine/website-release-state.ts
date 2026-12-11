export type WebsiteReleaseKind =
  /** A build or rebuild is running — the current live site (if any) stays online. */
  | "building"
  /** No preview exists yet (never built). */
  | "notBuilt"
  /** The head has changes no build froze yet — the preview is behind the edits. */
  | "headUnbuilt"
  /** The working website is built but was never published — the live site (if any) is a predecessor. */
  | "previewOnly"
  /** The working website is published, and a newer preview was built since. */
  | "previewAhead"
  /** The live site shows the built preview. */
  | "liveUpToDate";

export interface WebsiteReleaseState {
  kind: WebsiteReleaseKind;
  previewUrl: string | null;
  liveUrl: string | null;
  publishAllowed: boolean;
  canPublish: boolean;
}

/** The one-line customer sentence per state — translation keys, no numbers (the details stay in the versions drawer). */
export const WEBSITE_RELEASE_STATE_MESSAGES: Record<WebsiteReleaseKind, { withLive: string; withoutLive: string }> = {
  building: {
    withLive: "A new version is being built — your current website stays online until you publish the new one.",
    withoutLive: "Your website is being built.",
  },
  notBuilt: {
    withLive: "Your website is online; there is no newer preview.",
    withoutLive: "Nothing is built yet.",
  },
  headUnbuilt: {
    withLive: "Your changes are saved but not in any preview yet. Build the preview, check it, then publish.",
    withoutLive: "Your changes are saved but not in any preview yet. Build the preview, check it, then publish.",
  },
  previewOnly: {
    withLive: "The new version goes online only when you publish it. Until then visitors see the current version.",
    withoutLive: "Your website is built, but nobody can see it yet. Publishing puts it online for the first time.",
  },
  previewAhead: {
    withLive: "The new version goes online only when you publish it. Until then visitors see the current version.",
    withoutLive: "The new version goes online only when you publish it.",
  },
  liveUpToDate: {
    withLive: "Everything you built is online.",
    withoutLive: "Everything you built is online.",
  },
};

export const describeWebsiteReleaseState = (release: WebsiteReleaseState): string =>
  release.liveUrl
    ? WEBSITE_RELEASE_STATE_MESSAGES[release.kind].withLive
    : WEBSITE_RELEASE_STATE_MESSAGES[release.kind].withoutLive;
