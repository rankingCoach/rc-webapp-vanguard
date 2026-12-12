import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ColorPicker } from '@vanguard/ColorPicker/ColorPicker';
import { IconNames } from '@vanguard/Icon';
import { Label } from '@vanguard/Label/Label';
import { Render } from '@vanguard/Render/Render';
import { Slider } from '@vanguard/Slider/Slider';
import { FontWeights, Text } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

import styles from './ReviewWidget.module.scss';

const colorFieldIds = {
  buttonBackground: 'button-background',
  buttonBackgroundHover: 'button-background-hover',
  buttonText: 'button-text',
  buttonTextHover: 'button-text-hover',
  widgetText: 'widget-text',
  widgetBackground: 'widget-background',
} as const;

export type ReviewWidgetColor = keyof typeof colorFieldIds;

export interface ReviewWidgetProps {
  layout?: 'panel' | 'cards';
  simplifiedView?: boolean;
  labels: Record<ReviewWidgetColor | 'copy' | 'save', string>;
  loading?: ReactNode;
  empty?: ReactNode;
  /** Present while the host widget is available for editing. */
  ready?: {
    preview: ReactNode;
    preferredSite: ReactNode;
    cornerRoundness: ReactNode;
    language: ReactNode;
    positiveResponse: ReactNode;
    negativeResponse: ReactNode;
    colors: Partial<Record<ReviewWidgetColor, string>>;
    opacity: { value?: number; formatted: string; label: string; onValueChange: (value: number) => void };
    saving?: boolean;
    onColorChange: (field: ReviewWidgetColor, color: string) => void;
    onCopy: () => void;
    onSave: () => void;
  };
}

export const ReviewWidget = ({
  layout = 'panel', simplifiedView = false, labels, loading, empty, ready,
}: ReviewWidgetProps) => {
  const hasDesignLanguage = useHasDesignLanguageAttribute();
  const isCards = layout === 'cards';
  if (loading) return <>{loading}</>;
  if (!ready) return isCards ? <>{empty}</> : <div className={styles.container}>{empty}</div>;

  const colorField = (field: ReviewWidgetColor) => (
    <ColorPicker
      label={labels[field]}
      testId={`review-widget-color-${colorFieldIds[field]}`}
      color={ready.colors[field]}
      onColorChange={(color) => ready.onColorChange(field, color)}
    />
  );
  const { opacity } = ready;
  const colourFields = (
    <>
      {colorField('buttonBackground')}
      {colorField('buttonBackgroundHover')}
      {colorField('buttonText')}
      {colorField('buttonTextHover')}
      <div className={styles.formInputStack}>{colorField('widgetText')}</div>
      <div className={styles.formInputStack}>
        {colorField('widgetBackground')}
        {!simplifiedView && (
          <div className={isCards ? styles.cardsSlider : undefined} data-testid="review-widget-transparency">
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
    </>
  );

  const language = <div className={styles.languageInputStack}>{ready.language}</div>;
  const saveButton = (
    <Button
      testId="review-widget-save"
      type={hasDesignLanguage ? ButtonTypes.primary : undefined}
      size={hasDesignLanguage ? ButtonSizes.large : ButtonSizes.extraLarge}
      isLoading={ready.saving}
      disabled={ready.saving}
      onClick={ready.onSave}
      translate={false}
    >
      {labels.save}
    </Button>
  );

  if (isCards) {
    const settingsCards = (
      <>
        <SurfaceCard padded clipContent={false} className={styles.cardStack} testId="ReviewWidget_AppearanceCard">
          {ready.cornerRoundness}
          <div className={styles.formInputGroup}>{colourFields}</div>
        </SurfaceCard>
        <SurfaceCard padded clipContent={false} className={classNames(styles.cardStack, styles.siteCard)} testId="ReviewWidget_SiteLanguageCard">
          {ready.preferredSite}
          {language}
        </SurfaceCard>
        <SurfaceCard padded className={styles.cardStack} testId="ReviewWidget_AutoResponsesCard">
          {ready.positiveResponse}
          {ready.negativeResponse}
          <div className={styles.cardsActions}>{saveButton}</div>
        </SurfaceCard>
      </>
    );
    return (
      <div className={hasDesignLanguage ? styles.dlCardsGrid : styles.cardsGrid}>
        <SurfaceCard
          padded
          className={classNames(styles.cardStack, hasDesignLanguage && styles.dlPreviewCard)}
          testId="ReviewWidget_PreviewCard"
        >
          {ready.preview}
        </SurfaceCard>
        {hasDesignLanguage ? <div className={styles.dlSettingsStack}>{settingsCards}</div> : settingsCards}
      </div>
    );
  }

  const copyButton = (
    <Button
      size={ButtonSizes.extraLarge}
      iconLeft={IconNames.duplicate}
      onClick={ready.onCopy}
      disabled={ready.saving}
      translate={false}
    >
      {labels.copy}
    </Button>
  );

  return (
    <div className={styles.container}>
      <Render if={simplifiedView} className={styles.alignSelfCenter}>{copyButton}</Render>
      <div className={styles.body}>
        <div className={styles.widgetContainer}>
          {!simplifiedView && copyButton}
          {ready.preview}
        </div>
        <div className={styles.formContainer}>
          {!simplifiedView && <>{ready.preferredSite}{ready.cornerRoundness}</>}
          <div className={simplifiedView ? styles.formInputGroupColumn : styles.formInputGroup}>
            {colourFields}
            {!simplifiedView && language}
          </div>
          {!simplifiedView && <>{ready.positiveResponse}{ready.negativeResponse}{saveButton}</>}
        </div>
      </div>
    </div>
  );
};
