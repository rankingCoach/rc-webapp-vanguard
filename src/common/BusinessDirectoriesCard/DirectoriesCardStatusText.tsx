import { IconSize } from '@vanguard/Icon/Icon';
import { TextTypes } from '@vanguard/Text/Text';
import { TextIcon } from '@common/TextIcon/TextIcon';
import type { StatusDetails } from './types';

export interface DirectoriesCardStatusTextProps {
  statusDetails: StatusDetails;
}

/** What the directory status means ("Your company is only partially…"), one line per message, with the status icon. */
export const DirectoriesCardStatusText = (props: DirectoriesCardStatusTextProps) => {
  const { statusDetails } = props;
  const statusTexts = Array.isArray(statusDetails.statusText) ? statusDetails.statusText : [statusDetails.statusText];

  return (
    <>
      {statusTexts.map((text, index) => {
        return (
          <TextIcon
            key={index}
            icon={statusDetails.statusTextIcon}
            textType={TextTypes.textHelp}
            iconSize={IconSize.small}
            iconHasCircle={true}
            iconCircleSize={32}
            iconFillColor={statusDetails.iconCircleColor}
            iconColor={statusDetails.iconColor}
          >
            {text}
          </TextIcon>
        );
      })}
    </>
  );
};
