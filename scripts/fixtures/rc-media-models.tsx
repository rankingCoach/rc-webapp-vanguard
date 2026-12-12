/**
 * rc-webapp's MediaManagerImage (W3 tree, models/ddd/App/Domain/Common/Entities/MediaManager/Files/Images) as the
 * BusinessLogoPicker container passes it: the fields the picker reads, nullability verbatim. Type-checked under rc's
 * strict settings by scripts/_rc-model-props.spec.ts; never bundled.
 */
import type { BusinessLogoPickerProps } from '../../src/common/BusinessLogoPicker/BusinessLogoPicker';

type MediaManagerImage = { fileId?: string | null; fileName?: string | null; objectType: string | null };

export type RcLogoPickerProps = BusinessLogoPickerProps<MediaManagerImage>;
