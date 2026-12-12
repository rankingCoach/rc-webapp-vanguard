import { InfoIcon } from '@common/InfoIcon/InfoIcon';
import type { ReviewWidgetColor } from '@common/ReviewWidget/ReviewWidget';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ColorPicker } from '@vanguard/ColorPicker/ColorPicker';
import { IconNames, IconSize } from '@vanguard/Icon';
import { Label } from '@vanguard/Label/Label';
import { Render } from '@vanguard/Render/Render';
import { Slider } from '@vanguard/Slider/Slider';
import { Switch } from '@vanguard/Switch/Switch';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

import styles from './ReputationWidget.module.scss';

const colorFieldIds: Record<ReviewWidgetColor, string> = {
  buttonBackground: 'button-background',
  buttonBackgroundHover: 'button-background-hover',
  buttonText: 'button-text',
  buttonTextHover: 'button-text-hover',
  widgetText: 'widget-text',
  widgetBackground: 'widget-background',
};

export interface ReputationWidgetProps {
  layout?: 'panel' | 'cards';
  simplifiedView?: boolean;
  labels: Record<ReviewWidgetColor | 'copy' | 'save', string>;
  loading?: ReactNode;
  empty?: ReactNode;
  /** Present while the host considers this widget eligible for editing. */
  ready?: {
    preview: ReactNode;
    previewInset?: boolean;
    sizeField: ReactNode;
    cornerRoundness: ReactNode;
    reviewSources: ReactNode;
    ratings?: { title: string; hint: string; label: string; checked: boolean; onChange: (enabled: boolean) => void };
    formLink: ReactNode;
    language: ReactNode;
    buttonText: ReactNode;
    colors: Partial<Record<ReviewWidgetColor, string>>;
    opacity: { value?: number; formatted: string; label: string; onValueChange: (value: number) => void };
    saving?: boolean;
    disabled?: boolean;
    onColorChange: (field: ReviewWidgetColor, color: string) => void;
    onCopy: () => void;
    onSave: () => void;
  };
}

export const ReputationWidget = ({
  layout = 'panel', simplifiedView = false, labels, loading, empty, ready,
}: ReputationWidgetProps) => {
  const hasDesignLanguage = useHasDesignLanguageAttribute();
  const isCards = layout === 'cards';
  if (loading) return <>{loading}</>;
  if (!ready) return isCards ? <>{empty}</> : <div className={styles.container}>{empty}</div>;

  const colorField = (field: ReviewWidgetColor) => (
    <ColorPicker
      label={labels[field]}
      testId={`reputation-widget-color-${colorFieldIds[field]}`}
      color={ready.colors[field]}
      onColorChange={(color) => ready.onColorChange(field, color)}
    />
  );
  const { ratings, opacity } = ready;
  const configForm = (
    <div className={isCards ? styles.cardsConfig : classNames(styles.configContainer, simplifiedView && styles.flexColumn)}>
      <div className={styles.left}>
        {ready.sizeField}
        {!simplifiedView && (
          <>
            {ready.cornerRoundness}
            {ready.reviewSources}
            {ratings && (
              <div data-testid="reputation-widget-five-stars-only">
                <div className={styles.reviewsRatingLabel}>
                  <Text type={TextTypes.text} fontWeight={FontWeights.bold} className={styles.fieldLabel} translate={false}>
                    {escapeHtmlText(ratings.title)}
                  </Text>
                  <InfoIcon message={ratings.hint} size={IconSize.small} />
                </div>
                <Switch checked={ratings.checked} onCheckedChange={(enabled) => ratings.onChange(enabled)}>{ratings.label}</Switch>
              </div>
            )}
            <div data-testid="reputation-widget-form-link">{ready.formLink}</div>
            <div>{ready.language}</div>
            <div className={styles.maxQuarterWidth} data-testid="reputation-widget-button-text">{ready.buttonText}</div>
          </>
        )}
      </div>
      <div className={styles.right}>
        <div className={simplifiedView ? styles.rightSimplified : styles.col}>
          <div className={styles.group}>
            {colorField('buttonBackground')}
            {colorField('buttonBackgroundHover')}
          </div>
          <div className={styles.group}>
            {colorField('buttonText')}
            {colorField('buttonTextHover')}
          </div>
          <div className={styles.group}>
            <div className={styles.formInputStack}>{colorField('widgetText')}</div>
            <div className={styles.formInputStack}>
              {colorField('widgetBackground')}
              {!simplifiedView && (
                <div className={isCards ? styles.cardsSlider : undefined} data-testid="reputation-widget-transparency">
                  {hasDesignLanguage ? (
                    <div className={styles.sliderLabelRow}>
                      <Text fontWeight={FontWeights.bold} className={styles.fieldLabel} translate={false}>
                        {escapeHtmlText(opacity.label)}
                      </Text>
                      <Text translate={false} className={styles.sliderValue}>{opacity.formatted}</Text>
                    </div>
                  ) : <Label value={opacity.label} />}
                  <Slider
                    value={opacity.value ?? 0}
                    type="primary"
                    min={0}
                    max={100}
                    step={10}
                    onValueChange={(value, details) => {
                      if (typeof value === 'number' && details.reason !== 'imperative') opacity.onValueChange(value);
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
  const saveButton = (
    <Button
      testId="reputation-widget-save"
      type={hasDesignLanguage ? ButtonTypes.primary : undefined}
      size={hasDesignLanguage ? ButtonSizes.large : ButtonSizes.extraLarge}
      isLoading={ready.saving}
      disabled={ready.disabled}
      onClick={ready.onSave}
      translate={false}
    >
      {labels.save}
    </Button>
  );

  if (isCards) {
    return (
      <>
        <SurfaceCard
          className={classNames(styles.previewCard, ready.previewInset && styles.previewCardInset)}
          testId="ReputationWidget_PreviewCard"
        >
          {ready.preview}
        </SurfaceCard>
        <SurfaceCard padded clipContent={false} className={styles.settingsCard} testId="ReputationWidget_SettingsCard">
          {configForm}
          <div className={styles.cardsActions}>{saveButton}</div>
        </SurfaceCard>
      </>
    );
  }

  const copyButton = (
    <Button
      size={ButtonSizes.extraLarge}
      iconLeft={IconNames.duplicate}
      onClick={ready.onCopy}
      disabled={ready.disabled}
      translate={false}
    >
      {labels.copy}
    </Button>
  );

  return (
    <div className={styles.container}>
      <Render if={simplifiedView} className={styles.alignSelfCenter}>{copyButton}</Render>
      <div className={styles.widgetContainer}>{ready.preview}</div>
      {configForm}
      {!simplifiedView && (
        <div className={styles.actionContainer}>
          <div className={styles.left}>{copyButton}</div>
          <div className={styles.center}>{saveButton}</div>
        </div>
      )}
    </div>
  );
};
