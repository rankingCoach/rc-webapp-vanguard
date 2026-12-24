# Removing the design-language look: checklist

Branch `feature/5.0-agent-theme-components`. Answers: the review page (https://claude.ai/artifact/XB6sFvyLYoizgM9onAnRXd),
read on 2026-12-23. A ticked point is changed and checked in Classic, with the empty attribute and in Default, in light and
dark, at 1280px and 360px. "Accept" means Classic takes the design-language styling.

## Before batch A

- [x] 1 ReviewCard
- [x] 2 SectionMissing
- [x] 3 PermissionNotice
- [x] 4 PageSectionRecommended
- [x] 5 CampaignUpsellingTrigger

## A. Shared parts (committed)

- [x] 38 InfoIcon: accept, through props
- [x] 39 EmptyStateBlock: accept (was already done; a story check was added)
- [x] 49 EditableCard: accept
- [x] 51 DesignLanguageAccent: accept, also in Classic
- [x] 53 SurfaceCard: 24px corners and the softer shadow, text not cut off
- [x] 54 DashboardCard: accept
- [x] 57 HoverableCard: accept (inside a split pane it waits for 10 SplitDialog)

## B. Page states and figures (committed)

- [x] 6 EntityListPage: smaller error and empty states, page background stays
- [x] 9 StatusInfo: accept
- [x] 21 Categories: smaller "Primary category" text
- [x] 22 InsightsSummary: accept
- [x] 23 AccountInsightItem: accept

## C. Dialogs (committed)

- [x] 11 SubtopicDetails: accept, without the close button of DrawerLayout
- [x] 12 ReputationReviewBoosterSendInvitationModal: accept
- [x] 15 ShortenUrlModal: accept
- [x] 33 BusinessLogoPicker: accept

## D. Reputation (committed)

- [x] 13 ReputationTopicCard: accept
- [x] 14 ReputationAtGlanceReport: accept, PageSection stays
- [x] 30 ReputationWidget: opacity percentage only, Classic Save button
- [x] 31 ReviewWidget: opacity percentage only, Classic Save button
- [x] 58 ReputationReviewSourcesList: accept

## E. Insights and lists (committed)

- [x] 16 AccountOverviewInsights: accept
- [x] 17 InsightsReportCard: accept
- [x] 18 EngagementPostsList: back to Classic
- [x] 24 CustomerListTable: accept
- [x] 28 BudgetUsageSlider: accept
- [x] 32 PerformanceCard: accept

## F. Business profile (committed)

- [x] 19 PhoneNumbers: accept
- [x] 20 ServiceAreas: accept
- [x] 25 BusinessDirectoriesList: without the blue outline and the bottom divider
- [x] 27 CompetitorsMap: accept
- [x] 37 VerificationPinInput: accept
- [x] 55 BusinessDirectoriesCard: accept

## G. AI visibility (committed)

- [x] 8 AiVisibilityOverallCard: accept
- [x] 43 AiVisibilitySearchesAndAnswers: accept
- [x] 44 OnlineVisibilityReportRankings: accept (on phones the tab "Google Organic Search" is cut off in that look; fix it with this point)
- [x] 52 AiVisibilityPending: accept
- [x] 56 AiVisibilityCategoriesCard: accept

## H. Charts, chips and small parts (committed)

- [x] 7 CompetitionChart: accept, but the stars on the scale and in the cards stay Classic
- [x] 40 CapabilityChip: accept
- [x] 41 ConnectionChip: accept
- [x] 46 CompetitorBusinessPicture: accept
- [x] 47 EngagementBoxCard: accept
- [x] 48 AdPreview: accept

## I. The rest (committed)

- [x] 26 TopTasks: accept, first button keeps the yellow accent
- [x] 45 AgentIncentiveBanner: accept
- [x] 59 EngagementCard: accept
- [x] 60 SelectionPill: accept

## J. Answered after the list was written: all "accept" (committed)

- [x] 61 PlacePermissionSelect
- [x] 62 ChartLegendLine
- [x] 63 ListingServiceConnectionDetails
- [x] 64 PublishingBoardPublishingModal
- [x] 65 EditOpeningTimes
- [x] 66 BusinessLogoSquareEditor
- [x] 67 ListingServiceTitle

## K. Changed from "Discuss" on 2026-12-23 (committed)

- [x] 29 ReputationYouVsCompetitors: back to Classic
- [x] 34 FlatPage: accept
- [x] 35 ListPage: accept
- [x] 36 PageSection: accept
- [x] 10 SplitDialog: accept
- [x] 50 DrawerLayout: back to Classic, with the muted button
- [x] 42 ToggleChip: accept

## L. Found on 2026-12-23, all "accept"

- [x] 68 FormAiAssistant
- [x] 69 InsightsPhoneRows
- [x] 70 GaPitchCard
- [x] 71 BusinessConnectAccountsBoard
- [x] 72 AgentShaderBackground
- [x] 73 FocusRingColour
