import { convertKebabCaseToTitleCase } from '@helpers/convert-kebab-case-to-title-case';
import { ElementMeta } from './editor-bridge.types';

/** Longest label shown in the chip (type + content) before it's ellipsized. */
const MAX_LABEL_LENGTH = 32;

const truncate = (text: string): string => {
  const trimmed = text.trim();
  return trimmed.length > MAX_LABEL_LENGTH ? `${trimmed.slice(0, MAX_LABEL_LENGTH).trimEnd()}…` : trimmed;
};

/** The content snippet for the selection: copy for text, alt for images, family for sections. */
const getContent = (meta: ElementMeta): string | undefined => {
  if (meta.isText) return meta.text?.trim() || undefined;
  if (meta.isImage) return meta.alt?.trim() || undefined;
  return meta.family ? convertKebabCaseToTitleCase(meta.family) : undefined;
};

/** The content kind shown as the chip's prefix. */
const getCategory = (meta: ElementMeta): string => {
  if (meta.isText) return 'Text';
  if (meta.isImage) return 'Image';
  return 'Section';
};

/**
 * Human-readable label for the selection chip in the chat input — combines the type and (when
 * available) a content snippet, truncated as a whole so the chip never overflows:
 *   - text  -> "Text: <copy snippet>"   (bare "Text" when empty)
 *   - image -> "Image: <alt>"           (bare "Image" when untagged)
 *   - section -> "Section: <family>"    (bare "Section" when the generator left none)
 */
export const getSelectionLabel = (meta: ElementMeta): string => {
  const category = getCategory(meta);
  const content = getContent(meta);
  return truncate(content ? `${category}: ${content}` : category);
};
