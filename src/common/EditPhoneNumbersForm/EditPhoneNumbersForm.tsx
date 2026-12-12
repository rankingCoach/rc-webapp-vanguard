import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Form } from '@vanguard/Form/Form';
import { IconNames } from '@vanguard/Icon/IconNames';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { Input, type InputProps } from '@vanguard/Input/Input';
import { FontWeights, Text } from '@vanguard/Text/Text';
import { type ComponentProps, useState } from 'react';
import styles from './EditPhoneNumbersForm.module.scss';

const phoneFields = [
  {
    key: 'additionalPhone',
    label: 'Additional phone number',
    addLabel: 'Add additional phone',
    testId: 'business-profile-phone-numbers-edit-phone-additional',
  },
  {
    key: 'mobilePhone',
    label: 'Mobile phone',
    addLabel: 'Add mobile number',
    testId: 'business-profile-phone-numbers-edit-mobile',
  },
  { key: 'fax', label: 'Fax', addLabel: 'Add fax', testId: 'business-profile-phone-numbers-edit-fax' },
] as const;

const chatFields = [
  { key: 'whatsappPhone', label: 'WhatsApp', addLabel: 'Add WhatsApp', testId: undefined },
  { key: 'smsPhone', label: 'SMS', addLabel: 'Add SMS', testId: undefined },
] as const;

type OptionalField = (typeof phoneFields)[number] | (typeof chatFields)[number];
export type OptionalPhoneNumberKey = OptionalField['key'];
export type PhoneNumberKey = 'primaryPhone' | OptionalPhoneNumberKey;

export interface EditPhoneNumbersFormProps {
  numbers: Partial<Record<PhoneNumberKey, string>>;
  formConfig?: ComponentProps<typeof Form>['config'];
  fieldBindings?: Partial<Record<PhoneNumberKey, InputProps['formconfig']>>;
  onNumberChange?: (key: PhoneNumberKey, value: string) => void;
  onRemoveNumber?: (key: OptionalPhoneNumberKey) => void;
  showFooterButtons?: boolean;
  savable?: boolean;
  savingInProgress?: boolean;
  onSave?: () => void;
  onCancel?: () => void;
}

export function EditPhoneNumbersForm({
  numbers,
  formConfig,
  fieldBindings,
  onNumberChange,
  onRemoveNumber,
  showFooterButtons = false,
  savable = false,
  savingInProgress = false,
  onSave,
  onCancel,
}: EditPhoneNumbersFormProps) {
  const [visibleFields, setVisibleFields] = useState(
    () => new Set([...phoneFields, ...chatFields].map(({ key }) => key).filter((key) => !!numbers[key])),
  );

  const showField = (key: OptionalPhoneNumberKey) => setVisibleFields((current) => new Set(current).add(key));
  const removeField = (key: OptionalPhoneNumberKey) => {
    setVisibleFields((current) => new Set([...current].filter((visible) => visible !== key)));
    onRemoveNumber?.(key);
  };

  const inputProps = (key: PhoneNumberKey): Pick<InputProps, 'formconfig' | 'value' | 'onValueChange'> => ({
    formconfig: fieldBindings?.[key],
    value: numbers[key] ?? '',
    onValueChange: onNumberChange
      ? (value, { reason }) => {
          if (reason === 'input-change') onNumberChange(key, value);
        }
      : undefined,
  });

  const optionalInput = ({ key, label, testId }: OptionalField) => {
    const isChat = key === 'smsPhone' || key === 'whatsappPhone';
    return (
      <AnimatedConditional
        key={key}
        condition={visibleFields.has(key)}
        className={key === 'whatsappPhone' ? styles.whatsappSection : undefined}
      >
        {key === 'whatsappPhone' && (
          <InfoBox
            type="info"
            title="A Valid WhatsApp Business Phone Number"
            description="The number you use must be a valid phone number that is registered and active on the WhatsApp Business App or WhatsApp Business API."
          />
        )}
        <div className={styles.inputWithDeleteButton}>
          <Input {...inputProps(key)} label={label} testId={testId} className={styles.inputField} />
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.default}
            ariaLabel={`Remove ${isChat ? label : label.toLowerCase()}`}
            icon={IconNames.trash}
            iconPosition={isChat ? 'left' : 'right'}
            iconColor={isChat ? 'var(--n500, currentColor)' : 'var(--fn-fg-light, currentColor)'}
            onClick={() => removeField(key)}
          />
        </div>
      </AnimatedConditional>
    );
  };

  const addButtons = (fields: readonly OptionalField[]) => (
    <div className={styles.addButtonsContainer}>
      {fields.map(({ key, addLabel }) => (
        <AnimatedConditional key={key} condition={!visibleFields.has(key)}>
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.default}
            icon={IconNames.add}
            onClick={() => showField(key)}
          >
            {addLabel}
          </Button>
        </AnimatedConditional>
      ))}
    </div>
  );

  return (
    <div className={styles.form}>
      <Form config={formConfig}>
        <Text fontWeight={FontWeights.bold} className={styles.phoneNumbersTitle}>
          Phone numbers
        </Text>
        <Input
          {...inputProps('primaryPhone')}
          label="Phone number"
          testId="business-profile-phone-numbers-edit-phone"
        />
        {phoneFields.map(optionalInput)}
        {addButtons(phoneFields)}
        <div className={styles.chatSection}>
          <Text fontWeight={FontWeights.bold}>Chat option on Google</Text>
          <Text>Allow customers to chat with your business via SMS or WhatsApp from your Google Business Profile.</Text>
          {chatFields.map(optionalInput)}
          {addButtons(chatFields)}
        </div>
      </Form>
      {showFooterButtons && (
        <div className={styles.footerButtons}>
          <Button
            size={ButtonSizes.extraLarge}
            type={ButtonTypes.primary}
            disabled={!savable || savingInProgress}
            isLoading={savingInProgress}
            icon={IconNames.save}
            onClick={onSave}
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
    </div>
  );
}
