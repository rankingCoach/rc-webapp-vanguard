import styles from './ListPageRefreshButton.module.scss';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon';
import { Popover } from '@vanguard/Popover/Popover';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { DomUtils, parseDocument } from 'htmlparser2';

export interface ListPageRefreshAction {
  /**
   * Translation key of the tooltip and the accessible name, e.g. "Refresh posts"; caller text when `translate` is false.
   * Either way the text is trusted markup: the tooltip renders its tags, the accessible name is its text content.
   */
  label: string;
  /** Whether `label` is a translation key (default `true`). `false` uses caller text that is already translated. */
  translate?: boolean;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  testId?: string;
}

export interface ListPageRefreshButtonProps {
  action: ListPageRefreshAction;
}

/**
 * The list's refresh as a round icon button at the end of the filter row (GST-56): a muted button, glass on the cloud
 * under the design language, with its label as tooltip and accessible name.
 */
/** The text a markup label reads as, tags dropped and entities decoded (same result on server and client). */
const textContent = (markup: string) => DomUtils.textContent(parseDocument(markup));

export const ListPageRefreshButton = (props: ListPageRefreshButtonProps) => {
  const { action } = props;
  const {
    label,
    onClick,
    loading = false,
    disabled = false,
    testId = 'list-page-refresh-button',
    translate = true,
  } = action;

  return (
    <Popover
      message={
        translate ? (
          label
        ) : (
          <Text type={TextTypes.textHelp} translate={false}>
            {label}
          </Text>
        )
      }
      position="top"
    >
      <span className={styles.anchor}>
        <Button
          type={ButtonTypes.muted}
          size={ButtonSizes.extraLarge}
          icon={IconNames.refresh}
          rounded
          isLoading={loading}
          disabled={disabled}
          onClick={onClick}
          ariaLabel={textContent(translate ? translationService.get(label).value : label)}
          testId={testId}
        />
      </span>
    </Popover>
  );
};
