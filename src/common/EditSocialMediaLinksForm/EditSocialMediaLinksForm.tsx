import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { Input, type InputProps } from '@vanguard/Input/Input';
import { Select } from '@vanguard/Select/Select';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import styles from './EditSocialMediaLinksForm.module.scss';

const networkLabels = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  pinterest: 'Pinterest',
  tiktok: 'TikTok',
  twitter: 'X (Twitter)',
  youtube: 'YouTube',
} as const;

export type SocialMediaNetwork = keyof typeof networkLabels;

const networkOptions = (Object.keys(networkLabels) as SocialMediaNetwork[]).map((value, index) => ({
  key: index + 1,
  value,
  title: networkLabels[value],
}));

export interface EditSocialMediaLinksFormProps {
  activeNetworks: readonly SocialMediaNetwork[];
  urls: Partial<Record<SocialMediaNetwork, string | null>>;
  /** Optional native Vanguard field bindings supplied by the host Form. */
  fieldBindings?: Partial<Record<SocialMediaNetwork, InputProps['formconfig']>>;
  /**
   * The host Form's config key per network. Each URL Input binds to it through the Form context (`field`), so it
   * validates, reports changes, and reports its removal to the Form even though it mounts inside this view. A network
   * with a field name ignores its `fieldBindings` entry and does not call `onUrlChange`: the binding writes its value.
   */
  fieldNames?: Partial<Record<SocialMediaNetwork, string>>;
  showFooterButtons?: boolean;
  savable?: boolean;
  savingInProgress?: boolean;
  onAddNetwork?: (network: SocialMediaNetwork) => void;
  onNetworkChange?: (previous: SocialMediaNetwork, next: SocialMediaNetwork) => void;
  onUrlChange?: (network: SocialMediaNetwork, value: string) => void;
  onRemoveNetwork?: (network: SocialMediaNetwork) => void;
  onSave?: () => void;
  onCancel?: () => void;
}

export function EditSocialMediaLinksForm({
  activeNetworks,
  urls,
  fieldBindings,
  fieldNames,
  showFooterButtons = false,
  savable = false,
  savingInProgress = false,
  onAddNetwork,
  onNetworkChange,
  onUrlChange,
  onRemoveNetwork,
  onSave,
  onCancel,
}: EditSocialMediaLinksFormProps) {
  const hasLinks = activeNetworks.length > 0;
  const unusedOptions = networkOptions.filter(({ value }) => !activeNetworks.includes(value));
  const nextNetwork = unusedOptions[0]?.value;

  return (
    <>
      <div>
        <Text type={TextTypes.text}>Build customer trust by sharing your social profiles</Text>
      </div>
      <div>
        <InfoBox type="info" position="start" description="Only business pages/profiles should be added." />
      </div>
      <div>
        {hasLinks && (
          <div className={styles.linkRowLabels} aria-hidden="true">
            <div className={styles.networkSelectLabel}>
              <Text type={TextTypes.text} fontWeight={FontWeights.bold}>
                Network
              </Text>
            </div>
            <div className={styles.urlInputLabel}>
              <Text type={TextTypes.text} fontWeight={FontWeights.bold}>
                URL
              </Text>
            </div>
          </div>
        )}
        <div className={styles.linksContainer}>
          {activeNetworks.map((network) => {
            const label = networkLabels[network];
            const options = networkOptions.filter(({ value }) => value === network || !activeNetworks.includes(value));
            const fieldName = fieldNames?.[network];
            const fieldConfig = fieldName ? undefined : fieldBindings?.[network];
            return (
              <div key={network} className={styles.linkRow}>
                <div className={styles.networkSelect}>
                  <Select
                    options={options}
                    value={network}
                    valueAsDefaultValue={false}
                    onValueChange={(value, details) => {
                      // A network swap replaces the row only once the host accepts it.
                      if ('cancel' in details) details.cancel();
                      const option = unusedOptions.find((item) => item.value === value);
                      if (option) onNetworkChange?.(network, option.value);
                    }}
                    placeholder="Select network"
                    textFieldProps={{ slotProps: { htmlInput: { 'aria-label': `${label} network` } } }}
                  />
                </div>
                <div className={styles.urlInput}>
                  <Input
                    field={fieldName}
                    formconfig={fieldConfig}
                    value={urls[network] ?? ''}
                    valueAsDefaultValue={false}
                    // A bound network is written by its Form binding; calling the host too would write it twice.
                    onValueChange={fieldName ? undefined : (value) => onUrlChange?.(network, value)}
                    placeholder="Enter URL"
                    textFieldProps={{ slotProps: { htmlInput: { 'aria-label': `${label} URL` } } }}
                  />
                </div>
                <div className={styles.removeButton}>
                  <Button
                    size={ButtonSizes.extraLarge}
                    type={ButtonTypes.default}
                    color="var(--fn-fg-light, currentColor)"
                    onClick={() => onRemoveNetwork?.(network)}
                    icon={IconNames.trash}
                    ariaLabel={`Remove ${label}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {nextNetwork && (
        <div className={styles.addAnotherButtonWrapper}>
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.default}
            onClick={() => onAddNetwork?.(nextNetwork)}
            icon={IconNames.add}
          >
            {hasLinks ? 'Add another' : 'Add your first social media link'}
          </Button>
        </div>
      )}
      {showFooterButtons && (
        <div className={styles.footerButtons}>
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.primary}
            onClick={onSave}
            disabled={!savable || savingInProgress}
            isLoading={savingInProgress}
            icon={IconNames.save}
          >
            Save
          </Button>
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.default}
            onClick={onCancel}
            disabled={savingInProgress}
          >
            Cancel
          </Button>
        </div>
      )}
    </>
  );
}
