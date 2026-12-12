/**
 * rc-webapp's generated competitors model types `ownLocationRankState` as a plain string (W3 tree, reputation-insights
 * slice). Type-checked under rc's strict settings by scripts/_rc-model-props.spec.ts; never bundled.
 */
import { mapCompetitors } from '../../src/common/CompetitorsMap/CompetitorsMap.mapper';
import { type CompetitorsMapProps, isOwnLocationRanked } from '../../src/common/CompetitorsMap/CompetitorsMap';

declare const rcOwnLocationRankState: string | null;

export const rcProp: CompetitorsMapProps['ownLocationRankState'] = rcOwnLocationRankState;
export const rcRanked: boolean = isOwnLocationRanked(rcOwnLocationRankState);
export const rcMapped = mapCompetitors([], rcOwnLocationRankState);
