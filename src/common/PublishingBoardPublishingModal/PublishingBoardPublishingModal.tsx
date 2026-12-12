import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { alignItemsCenter, dFlexColumn, gap1, pb3, textAlignCenter } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Modal } from '@vanguard/Modal/Modal';
import { ModalBody } from '@vanguard/Modal/ModalBody/ModalBody';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import { LoadingModal } from '@vanguard/StandardModals/LoadingModal/LoadingModal';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { useState } from 'react';

export interface PublishingBoardPublishingModalProps {
  title: string;
  message: string;
  loadingLabel: string;
}

const testId = 'publishing-progress-dialog';

const ClassicPublishingPanel = ({ title, message, loadingLabel }: PublishingBoardPublishingModalProps) => {
  const { SvgIcon } = useDynamicImport('gifs/loading.gif');

  return (
    <Modal width="672px" testId={testId}>
      <ModalHeader>
        <Text type={TextTypes.heading4} fontWeight={FontWeights.bold} translate={false}>{escapeHtmlText(title)}</Text>
      </ModalHeader>
      <ModalBody>
        <div className={classNames(dFlexColumn, gap1, alignItemsCenter, textAlignCenter, pb3)}>
          <img src={SvgIcon || undefined} alt={loadingLabel} />
          <Text type={TextTypes.text} translate={false}>{escapeHtmlText(message)}</Text>
        </div>
      </ModalBody>
    </Modal>
  );
};

export const PublishingBoardPublishingModal = (props: PublishingBoardPublishingModalProps) => {
  // The look is chosen once, when the modal opens (4.0 picked the dialog type at open): the host resolved its copy for
  // that look, so a look switch while publishing must not swap the panel.
  const [designLanguage] = useState(useHasDesignLanguageAttribute());
  if (!designLanguage) return <ClassicPublishingPanel {...props} />;

  return (
    <LoadingModal
      title={props.title}
      message={props.message}
      close={() => {}}
      fullscreen={false}
      modalPosition="center"
      backgroundColor="var(--n000, var(--dl-surface, Canvas))"
      maxWidth="650px"
      testId={testId}
    />
  );
};
