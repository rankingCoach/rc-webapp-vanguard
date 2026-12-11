import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { alignItemsCenter, dFlex, dFlexColumn, gap2, gap4, justifyContentCenter, mb2, p4, w100 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { Modal, ModalBody, ModalFooter, ModalHeader, StandardModalProps } from '@vanguard/Modal';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export type ReviewCardFormAskExtraPermissionsProps = {
  title: string;
  text: string;
  negativeCtaText: string;
  positiveCtaText: string;
} & StandardModalProps<null>;

export const ReviewCardFormAskExtraPermissions = (props: ReviewCardFormAskExtraPermissionsProps) => {
  const { close, negativeCtaText, positiveCtaText, text, title } = props;
  const { SvgIcon } = useDynamicImport(`reputation/steps-picto.svg`);

  return (
    <Modal maxWidth={'672px'} modalPosition={'center'}>
      <ModalHeader type="info" closeFn={close}>
        <Text fontWeight={FontWeights.bold} type={TextTypes.heading4} className={classNames(mb2)}>
          {title}
        </Text>
      </ModalHeader>

      <ModalBody>
        <div className={classNames(dFlexColumn, gap4, p4)}>
          <Text textAlign={'center'}>{text}</Text>

          <div className={classNames(dFlex, w100, alignItemsCenter, justifyContentCenter, gap2)}>
            <img src={SvgIcon} width={32} height={32} alt={''} />
            <Text type={TextTypes.textHelp}>More steps will follow to finish this process.</Text>
          </div>
        </div>
      </ModalBody>

      <ModalFooter
        showTopBorder={true}
        buttonsPosition="between"
        positive={{
          cta: () => {
            close &&
              close({
                isOk: true,
              });
          },
          text: positiveCtaText,
        }}
        negative={{
          cta: () => {
            close &&
              close({
                isOk: false,
              });
          },
          text: negativeCtaText,
        }}
      />
    </Modal>
  );
};
