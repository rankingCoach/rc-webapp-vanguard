/**
 * CompetitorsMap Type
 */
export type CompetitorMapItem = {
  index: number;
  id: string;
  /** null for the own business when it has no real position in the ranking */
  position: number | null;
  rating: number;
  reviewsCount: number;
  imageUrl?: string;
  categoryName?: string;
  formattedAddress?: string;
  cityName?: string;
  lat: number;
  lng: number;
  companyName: string;
  isOwnLocation: boolean;
};

export type CompetitorsMapType = {
  competitors: CompetitorMapItem[];
  ownBusiness?: CompetitorMapItem;
  hoveredCompetitorIndex: number;
  clickedCompetitorIndex: number;
};

/**
 * State
 */
const initialState: CompetitorsMapType = {
  competitors: [],
  ownBusiness: undefined,
  hoveredCompetitorIndex: -1,
  clickedCompetitorIndex: -1,
};

enum CompetitorsMapActionType {
  setCompetitors = 'competitorsMapSlice/setCompetitors',
  setOwnBusiness = 'competitorsMapSlice/setOwnBusiness',
  setHoveredCompetitor = 'competitorsMapSlice/setHoveredCompetitor',
  setClickedCompetitor = 'competitorsMapSlice/setClickedCompetitor',
}

export type CompetitorsMapAction =
  | { type: CompetitorsMapActionType.setCompetitors; payload: CompetitorMapItem[] }
  | { type: CompetitorsMapActionType.setOwnBusiness; payload: CompetitorMapItem | undefined }
  | { type: CompetitorsMapActionType.setHoveredCompetitor; payload: { index: number; hovered: boolean } }
  | { type: CompetitorsMapActionType.setClickedCompetitor; payload: { index: number } }
  | { type: '@@INIT' };

/**
 * Exports
 */
export const CompetitorsMapSlice = {
  setCompetitors: (payload: CompetitorMapItem[]): CompetitorsMapAction => ({
    type: CompetitorsMapActionType.setCompetitors,
    payload,
  }),
  setOwnBusiness: (payload: CompetitorMapItem | undefined): CompetitorsMapAction => ({
    type: CompetitorsMapActionType.setOwnBusiness,
    payload,
  }),
  setHoveredCompetitor: (payload: { index: number; hovered: boolean }): CompetitorsMapAction => ({
    type: CompetitorsMapActionType.setHoveredCompetitor,
    payload,
  }),
  setClickedCompetitor: (payload: { index: number }): CompetitorsMapAction => ({
    type: CompetitorsMapActionType.setClickedCompetitor,
    payload,
  }),
};

export const CompetitorsMapReducer = (
  state: CompetitorsMapType = initialState,
  action: CompetitorsMapAction,
): CompetitorsMapType => {
  switch (action.type) {
    case CompetitorsMapActionType.setCompetitors:
      return { ...state, competitors: action.payload };
    case CompetitorsMapActionType.setOwnBusiness:
      return { ...state, ownBusiness: action.payload };
    case CompetitorsMapActionType.setHoveredCompetitor:
      return { ...state, hoveredCompetitorIndex: action.payload.hovered ? action.payload.index : -1 };
    case CompetitorsMapActionType.setClickedCompetitor:
      return { ...state, clickedCompetitorIndex: action.payload.index };
    default:
      return state;
  }
};
