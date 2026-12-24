import { Text, TextTypes } from '@vanguard/Text/Text';
import { Children, cloneElement, type ComponentProps, isValidElement, type ReactElement, type ReactNode } from 'react';

type ModalTitleProps = ComponentProps<typeof Text>;

const TITLE_INK = 'var(--vanguard-modal-title-ink)';

const getHeadingLevel = (type?: TextTypes): number | undefined => {
  const level = /^heading-(\d)$/.exec(type ?? '')?.[1];
  return level ? Number(level) : undefined;
};

/** Text props of a modal title: every heading from level 2 is the 20px title and keeps its level for assistive technology. */
export const getModalTitleProps = (type: TextTypes): Partial<ModalTitleProps> => {
  const level = getHeadingLevel(type);
  if (!level || level === 1) {
    return { type };
  }
  return { type: TextTypes.textIntro, color: TITLE_INK, role: 'heading', 'aria-level': level };
};

/**
 * Gives the title props to titles passed as `<Text>` children of ModalHeader. Without a `title`, the first child is the
 * title, also as a first-level heading or without a type. Any other type and an own colour stay the caller's.
 */
export const withModalTitleProps = (children: ReactNode, firstIsTitle: boolean): ReactNode =>
  Children.toArray(children).map((child, index) => {
    if (!isValidElement(child) || child.type !== Text) {
      return child;
    }
    const text = child as ReactElement<ModalTitleProps>;
    const { type, color } = text.props;
    const level = getHeadingLevel(type);
    const isTitle = firstIsTitle && index === 0;
    if (level === 1 && isTitle) {
      return cloneElement(text, {
        ...getModalTitleProps(TextTypes.heading2),
        'aria-level': 1,
        color: color ?? TITLE_INK,
      });
    }
    if (level && level > 1) {
      return cloneElement(text, { ...getModalTitleProps(type!), color: color ?? TITLE_INK });
    }
    if (!type && isTitle) {
      return cloneElement(text, { type: TextTypes.textIntro, color: color ?? TITLE_INK });
    }
    return child;
  });
