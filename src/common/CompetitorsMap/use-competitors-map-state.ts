import { createContext, Dispatch, useContext } from 'react';
import { type CompetitorsMapAction, CompetitorsMapReducer, type CompetitorsMapType } from './CompetitorsMap.slice';

export const CompetitorsMapContext = createContext<{
  state: CompetitorsMapType;
  dispatch: Dispatch<CompetitorsMapAction>;
  overlay?: HTMLDivElement | null;
  isEmailRender?: boolean;
} | null>(null);

const initialCompetitorsMapState = CompetitorsMapReducer(undefined, { type: '@@INIT' });
const ignoreAction: Dispatch<CompetitorsMapAction> = () => undefined;

// Mounted maps own their state; outside a map the parts render the empty state.
export const useCompetitorsMapState = () => useContext(CompetitorsMapContext)?.state ?? initialCompetitorsMapState;

export const useCompetitorsMapDispatch = () => useContext(CompetitorsMapContext)?.dispatch ?? ignoreAction;
