import { PUB_SUB_EVENTS, pubSubService } from '@helpers/pub-sub';
import { LineAlert } from '@vanguard/LineAlert/LineAlert';
import React, { useEffect, useState } from 'react';
import { Slide, SlideProps } from '../../primitives/react/Transitions/Slide';
import { Snackbar } from '../Snackbar/Snackbar';
import { SnackbarType } from './SnackBarService';

type Props = {};

//TODO the direction should be given from opts
function SlideTransitionLeft(props: SlideProps) {
  return <Slide {...props} direction="left" />;
}

export const SnackbarRoot = (props: Props) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [message, setMessage] = useState<string>('');
  const [onClose, seOnClose] = useState<(() => void) | null>(null);
  const [type, setType] = useState<SnackbarType | undefined>(undefined);

  useEffect(() => {
    const openSubscription = pubSubService.$sub(
      PUB_SUB_EVENTS.reactSnackbarOpen,
      ({ type, message, title, onClose }) => {
        //console.log("Snackbar: Open", type, message, title, onClose);
        setIsOpen(false);
        setMessage(message);
        seOnClose(() => onClose);
        setType(type);

        setTimeout(() => {
          setIsOpen(true);
        });
      },
    );

    const closeSubscription = pubSubService.$sub(PUB_SUB_EVENTS.reactSnackbarClose, ({ id }) => {
      //console.log("Snackbar: close", id);
      setIsOpen(false);
    });

    return () => {
      openSubscription.unsubscribe();
      closeSubscription.unsubscribe();
    };
  }, []);

  return (
    <section className={''} data-slot="snackbar-root">
      <Snackbar
        autoHideDuration={3000}
        TransitionComponent={SlideTransitionLeft}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        onOpenChange={(open) => {
          if (open) return;
          setIsOpen(false);
          onClose && onClose();
        }}
        open={isOpen}
      >
        <div>
          <LineAlert type={type}>{message}</LineAlert>
        </div>
      </Snackbar>
    </section>
  );
};
