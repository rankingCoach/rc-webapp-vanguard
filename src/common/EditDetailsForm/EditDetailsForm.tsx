import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Form, type FormStatus } from '@vanguard/Form/Form';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Input, type InputProps } from '@vanguard/Input/Input';
import type { ComponentProps } from 'react';
import styles from './EditDetailsForm.module.scss';

export interface EditDetailsFormProps<TFields = unknown> {
  companyName?: string;
  email?: string;
  formConfig?: ComponentProps<typeof Form<TFields>>['config'];
  companyNameBinding?: InputProps['formconfig'];
  emailBinding?: InputProps['formconfig'];
  onFormChange?: (status: FormStatus<TFields>) => void;
  onCompanyNameChange?: (value: string) => void;
  onEmailChange?: (value: string) => void;
  showFooterButtons?: boolean;
  savable?: boolean;
  savingInProgress?: boolean;
  onSave?: () => void;
  onCancel?: () => void;
}

export function EditDetailsForm<TFields = unknown>({
  companyName,
  email,
  formConfig,
  companyNameBinding,
  emailBinding,
  onFormChange,
  onCompanyNameChange,
  onEmailChange,
  showFooterButtons = false,
  savable = false,
  savingInProgress = false,
  onSave,
  onCancel,
}: EditDetailsFormProps<TFields>) {
  return (
    <div className={styles.form}>
      <Form config={formConfig} onChange={onFormChange}>
        <Input
          formconfig={companyNameBinding}
          label="Business name"
          value={companyName}
          testId="business-profile-details-edit-name"
          onValueChange={(value, { reason }) => {
            if (reason === 'input-change') onCompanyNameChange?.(value);
          }}
        />
        <Input
          formconfig={emailBinding}
          label="Business email"
          value={email}
          testId="business-profile-details-edit-email"
          onValueChange={(value, { reason }) => {
            if (reason === 'input-change') onEmailChange?.(value);
          }}
        />
      </Form>

      {showFooterButtons && (
        <div className={styles.footerButtons}>
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.primary}
            onClick={onSave}
            disabled={!savable}
            isLoading={savingInProgress}
            testId="business-profile-details-save-button"
            icon={IconNames.save}
          >
            Save
          </Button>
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.default}
            onClick={onCancel}
            disabled={savingInProgress}
            testId="business-profile-details-cancel-button"
          >
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}
