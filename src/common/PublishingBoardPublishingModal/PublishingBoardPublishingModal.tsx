import { LoadingModal } from '@vanguard/StandardModals/LoadingModal/LoadingModal';

export interface PublishingBoardPublishingModalProps {
  title: string;
  message: string;
  /** @deprecated No longer has an effect: LoadingModal names its picture itself. */
  loadingLabel?: string;
}

/** Shown while the host publishes: the standard loading dialog, which the user cannot close. */
export const PublishingBoardPublishingModal = ({ title, message }: PublishingBoardPublishingModalProps) => (
  <LoadingModal
    title={title}
    message={message}
    close={() => {}}
    fullscreen={false}
    modalPosition="center"
    backgroundColor="var(--n000, var(--vgk-role-surface, Canvas))"
    maxWidth="650px"
    testId="publishing-progress-dialog"
  />
);
