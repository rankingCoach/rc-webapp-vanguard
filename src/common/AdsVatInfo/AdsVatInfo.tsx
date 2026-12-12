import { InfoIcon } from '@common/InfoIcon/InfoIcon';
import { alignItemsCenter, dFlex, gap1 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { IconSize } from '@vanguard/Icon/Icon';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { Text, type TextReplacements, TextTypes } from '@vanguard/Text/Text';

type PaymentFeeNotice = { text: string; replacements?: TextReplacements };

export type AdsVatInfoProps = {
  className?: string;
  type?: 'simple' | 'info-box';
} & (
  | { formattedVatText: string; paymentFeeNotice?: undefined }
  | { formattedVatText?: string; paymentFeeNotice: PaymentFeeNotice }
);

export const AdsVatInfo = ({
  className,
  type = 'simple',
  formattedVatText,
  paymentFeeNotice,
}: AdsVatInfoProps) => {
  const netPrices = (
    <Text
      replacements={{ formatted_text: formattedVatText ?? '' }}
      color="var(--fn-fg-light)"
      type={TextTypes.textCaption}
    >
      All ads usage and budget settings are net prices (%formatted_text%).
    </Text>
  );

  return (
    <div className={classNames(dFlex, alignItemsCenter, gap1, className)}>
      {paymentFeeNotice ? (
        <InfoBox type="info" description={paymentFeeNotice.text} replacements={paymentFeeNotice.replacements} />
      ) : type === 'info-box' ? (
        <InfoBox type="info" description={netPrices} />
      ) : (
        <>
          {netPrices}
          <InfoIcon
            size={IconSize.small}
            message="When you are billed, the applicable VAT amount will be added to your invoice."
          />
        </>
      )}
    </div>
  );
};
