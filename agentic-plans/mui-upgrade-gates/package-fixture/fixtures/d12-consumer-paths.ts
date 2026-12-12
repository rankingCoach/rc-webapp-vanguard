import '@rankingcoach/vanguard/style.css';
import type { SplitViewElement } from '@rankingcoach/vanguard/Modal';
import { OVERLAY_BASE_Z_INDEX, OverlayStackingService } from '@rankingcoach/vanguard/OverlayStacking';
import type {
  OVERLAY_BASE_Z_INDEX as RootBaseZIndex,
  OverlayStackingService as RootOverlayService,
} from '@rankingcoach/vanguard';
import type { Equal, Expect, NotAny } from './_helpers';

// G5 (5.0): the exports are closed; the overlay ledger and SplitViewElement come from their public subpaths, typed
// the same as the root's. The old deep paths must not resolve:
// @ts-expect-error [G5] `./dist/*` is no longer exported
import type { SplitViewElement as DeepSplitViewElement } from '@rankingcoach/vanguard/dist/types/core/Modal/ModalSplitView/ModalSplitView';

export type ConsumerPublicPathChecks = [
  Expect<Equal<typeof OVERLAY_BASE_Z_INDEX, typeof RootBaseZIndex>>,
  Expect<Equal<typeof OverlayStackingService, typeof RootOverlayService>>,
  Expect<NotAny<typeof RootBaseZIndex>>,
  Expect<NotAny<typeof RootOverlayService>>,
  Expect<NotAny<SplitViewElement>>,
];
export type DeepPathIsGone = DeepSplitViewElement;
