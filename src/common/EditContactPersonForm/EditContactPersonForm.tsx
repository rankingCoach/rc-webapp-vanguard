import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Form, type FormStatus } from '@vanguard/Form/Form';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Input, type InputProps } from '@vanguard/Input/Input';
import { RadioButtonGroup } from '@vanguard/RadioButtonGroup/RadioButtonGroup';
import type { ComponentProps } from 'react';
import styles from './EditContactPersonForm.module.scss';

export type ContactPersonGenderOption = 'f' | 'm';
export type ContactPersonField = 'academicTitle' | 'firstName' | 'lastName' | 'email';

export interface EditContactPersonFormProps<TFields = unknown> {
  gender?: string | null;
  academicTitle?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  formConfig?: ComponentProps<typeof Form<TFields>>['config'];
  fieldBindings?: Partial<Record<ContactPersonField, InputProps['formconfig']>>;
  onFormChange?: (status: FormStatus<TFields>) => void;
  onGenderChange?: (gender: ContactPersonGenderOption) => void;
  onFieldChange?: (field: ContactPersonField, value: string) => void;
  showFooterButtons?: boolean;
  savable?: boolean;
  savingInProgress?: boolean;
  onSave?: () => void;
  onCancel?: () => void;
}

export function EditContactPersonForm<TFields = unknown>({
  gender,
  academicTitle,
  firstName,
  lastName,
  email,
  formConfig,
  fieldBindings,
  onFormChange,
  onGenderChange,
  onFieldChange,
  showFooterButtons = true,
  savable = false,
  savingInProgress = false,
  onSave,
  onCancel,
}: EditContactPersonFormProps<TFields>) {
  const fieldProps = (field: ContactPersonField): Pick<InputProps, 'formconfig' | 'onValueChange'> => ({
    formconfig: fieldBindings?.[field],
    onValueChange: onFieldChange
      ? (value, { reason }) => {
          if (reason === 'input-change') onFieldChange(field, value);
        }
      : undefined,
  });

  return (
    <>
      <Form config={formConfig} onChange={onFormChange} className={styles.form}>
        <RadioButtonGroup<ContactPersonGenderOption>
          value={gender === 'f' || gender === 'm' ? gender : null}
          direction="row"
          options={[
            { value: 'f', labelText: 'Ms.' },
            { value: 'm', labelText: 'Mr.' },
          ]}
          name="gender-options"
          onValueChange={(value) => onGenderChange?.(value)}
        />
        <Input {...fieldProps('academicTitle')} label="Title" value={academicTitle} className={styles.fullWidth} />
        <div className={styles.nameInputs}>
          <Input {...fieldProps('firstName')} label="First Name" value={firstName} required />
          <Input {...fieldProps('lastName')} label="Last Name" value={lastName} required />
        </div>
        <Input {...fieldProps('email')} label="Email" value={email} required className={styles.fullWidth} />
      </Form>

      {showFooterButtons && (
        <div className={styles.actions}>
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
