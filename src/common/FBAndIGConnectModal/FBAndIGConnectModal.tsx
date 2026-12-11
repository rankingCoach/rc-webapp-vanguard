import { IconNames } from '@vanguard/Icon/IconNames';
import { Modal } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
import { ModalFooter } from '@vanguard/Modal/ModalFooter/ModalFooter';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { classNames } from "@helpers/classNames";
import { alignItemsCenter, dFlex, gap2, justifyContentCenter, pt4, w100 } from "@globalStyles";
import styles from "./FBAndIGConnectModal.module.scss";

export type FBAnsIGConnectModalProps = {
  close: () => void;
  type: "FBAndIG" | "IG";
  FBConnectedPage?: string;
  ctaPositive: () => void;
  illustrationSrc?: string;
};
export const FBAnsIGConnectModal = (props: FBAnsIGConnectModalProps) => {
  const { close, type, FBConnectedPage, ctaPositive, illustrationSrc } = props;

  return (
    <Modal maxWidth={"672px"} modalPosition={"center"}>
      <ModalHeader closeFn={close}>
        <Text type={TextTypes.heading4} fontWeight={FontWeights.bold}>
          {type === "FBAndIG" ? "Connect your Facebook and Instagram" : "Connect your Instagram"}
        </Text>
      </ModalHeader>

      <ModalBody>
        <div className={styles.modalContent}>
          <Text type={TextTypes.text} replacements={{ FBConnectedPage: FBConnectedPage }} textAlign={"center"}>
            {type === "FBAndIG"
              ? "To establish the connection we need some permissions.After connecting a page, you can easily update it and create engagement with your customers. You can also connect your Instagram if it's linked to your Facebook page."
              : "To connect your Instagram, it must be linked to your Facebook page(%FBConnectedPage%).If everything is in order, we only require a few more permissions."}
          </Text>

          <div className={classNames(dFlex, w100, alignItemsCenter, justifyContentCenter, gap2, pt4)}>
            {illustrationSrc && <img src={illustrationSrc} width={32} height={32} alt="" />}
            <Text type={TextTypes.textHelp}>More steps will follow to finish this process.</Text>
          </div>
        </div>
      </ModalBody>

      <ModalFooter
        buttonsPosition={"between"}
        positive={{
          cta: () => {
            ctaPositive && ctaPositive();
          },
          text: "Connect account",
          icon: IconNames.arrowRight,
        }}
        negative={{
          cta: () => {
            close && close();
          },
          text: "Cancel",
        }}
      />
    </Modal>
  );
};
