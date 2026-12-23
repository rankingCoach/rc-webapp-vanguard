import { InfoIconModal } from '@common/InfoIcon/InfoIconModal/InfoIconModal';
import { breakpoints } from '@config/breakpoints';
import { useWindowResize } from '@custom-hooks/use-window.resize';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { ModalService } from '@vanguard/Modal/ModalService';
import { Popover, PopoverPosition, PopoverTheme } from '@vanguard/Popover/Popover';
import { TextReplacements } from '@vanguard/Text/Text';
import React, { useState } from 'react';

import styles from './InfoIcon.module.scss';

/** The light text colour, as `$text-light` in _surfaces.scss. */
const GLYPH_COLOR = 'var(--fn-fg-light, var(--vgk-role-fg-muted, light-dark(#506586, #b9c5d8)))';

export interface InfoIconProps {
  /** Which drawing of the icon is loaded. The disc is 20px and the icon 12px in every size. */
  size?: IconSize;
  message?: string | React.ReactNode;
  replacements?: TextReplacements;
  title?: string | React.ReactNode;
  position?: PopoverPosition;
  theme?: PopoverTheme;
  maxWidth?: string;
  handleClick?: (event: React.MouseEvent) => void;
  testId?: string;
  modalBackgroundColor?: string;
  hasModalPuller?: boolean;
  icon?: IconNames;
}

export const InfoIcon = (props: InfoIconProps) => {
  const {
    message,
    size = IconSize.large,
    title,
    replacements,
    testId = 'info-icon',
    maxWidth,
    modalBackgroundColor,
    hasModalPuller,
    icon = IconNames.info,
  } = props;

  const [modalId, setModalId] = useState<string>('');
  const width = useWindowResize();

  const openPreview = () => {
    const modalId = ModalService.open(
      <InfoIconModal
        hasPuller={hasModalPuller}
        backgroundColor={modalBackgroundColor}
        title={title}
        message={message}
        replacements={replacements}
        onTouchEnd={() => {
          ModalService.closeEv(modalId);
        }}
        onOutsideClick={() => {
          ModalService.closeEv(modalId);
        }}
      />,
    );
    return modalId;
  };

  // The tap modal has to cover exactly the widths where the Popover below hides itself
  // (hideUnderBreakpoint = desktop) — anything narrower than that and the icon would be inert.
  const handleClick = () => {
    if (width < breakpoints.desktop) {
      const id = openPreview();
      setModalId(id);
    } else {
      return;
    }
  };

  return (
    <Popover
      data-testid={`${testId}-`}
      replacements={replacements}
      position={'top'}
      message={message}
      title={title}
      hideUnderBreakpoint={breakpoints.desktop}
    >
      <span data-slot="info-icon" data-testid={testId} className={styles.container}>
        <Icon
          onClick={handleClick}
          color={GLYPH_COLOR}
          hasCircle={true}
          circleBorder={false}
          circleSize={20}
          forceSize={12}
          type={size}
          className={styles.icon}
        >
          {icon}
        </Icon>
      </span>
    </Popover>
  );
};
