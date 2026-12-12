import { ExpandableItem } from '@common/ExpandableItem/ExpandableItem';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Form, type FormStatus } from '@vanguard/Form/Form';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { Input, type InputProps } from '@vanguard/Input/Input';
import { Select, type SelectProps } from '@vanguard/Select/Select';
import { Text, TextTypes } from '@vanguard/Text/Text';
import type { ComponentProps } from 'react';
import styles from './EditWebsiteForm.module.scss';

export interface EditWebsiteFormProps<TFields = unknown> {
  websiteUrl: string;
  cmsOptions: readonly string[];
  selectedCms?: string;
  allowDomainChange?: boolean;
  formConfig?: ComponentProps<typeof Form<TFields>>['config'];
  websiteBinding?: InputProps['formconfig'];
  cmsBinding?: SelectProps['formconfig'];
  onFormChange?: (status: FormStatus<TFields>) => void;
  onCmsChange?: (cms: string) => void;
  onManageProjects?: () => void;
  showFooterButtons?: boolean;
  savable?: boolean;
  savingInProgress?: boolean;
  onSave?: () => void;
  onCancel?: () => void;
}

export function EditWebsiteForm<TFields = unknown>({
  websiteUrl,
  cmsOptions,
  selectedCms,
  allowDomainChange = true,
  formConfig,
  websiteBinding,
  cmsBinding,
  onFormChange,
  onCmsChange,
  onManageProjects,
  showFooterButtons = true,
  savable = false,
  savingInProgress = false,
  onSave,
  onCancel,
}: EditWebsiteFormProps<TFields>) {
  return (
    <>
      <Form config={formConfig} onChange={onFormChange} className={styles.form}>
        <Input
          formconfig={websiteBinding}
          label="Business website"
          value={websiteUrl}
          disabled
          required
          adornment={<Icon>{IconNames.lock}</Icon>}
          className={styles.fullWidthField}
        />

        {allowDomainChange && (
          <InfoBox
            type="info"
            description={
              <ExpandableItem
                centerSummary={false}
                centerDetails={false}
                summary="How to change your domain"
                details={
                  <div>
                    <Text type={TextTypes.textHelp} links={{ link: { text: '', onClick: () => onManageProjects?.() } }}>
                      {
                        'If you would like to change your domain, you can do so in the <link>Manage Projects</link> section. You will need to delete your current project to create a new one. If your current website has been relocated to another domain and you would like to keep your settings and data, please contact customer support.'
                      }
                    </Text>
                    <Text type={TextTypes.textHelp}>
                      {
                        'Please note that this only works with a one-to-one change of the domain. If the website’s content or the domain name differs significantly from the initial project, you may have to redo some or all of the tasks again.'
                      }
                    </Text>
                  </div>
                }
              />
            }
          />
        )}

        <Select
          formconfig={cmsBinding}
          options={cmsOptions.map((name, index) => ({ key: index, value: name, title: name }))}
          required
          label="Select CMS"
          value={selectedCms}
          onValueChange={(value, details) => {
            if (details.reason !== 'imperative') onCmsChange?.(String(value));
          }}
          className={styles.fullWidthField}
        />
      </Form>

      {showFooterButtons && (
        <div className={styles.footerButtons}>
          <Button
            size={ButtonSizes.extraLarge}
            onClick={onSave}
            disabled={!savable || savingInProgress}
            isLoading={savingInProgress}
            icon={IconNames.save}
          >
            Save
          </Button>
          <Button size={ButtonSizes.extraLarge} type={ButtonTypes.default} onClick={onCancel}>
            Cancel
          </Button>
        </div>
      )}
    </>
  );
}
