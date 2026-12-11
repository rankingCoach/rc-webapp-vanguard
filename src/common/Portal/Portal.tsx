import { PropsWithChildren, useState } from 'react';
import { createPortal } from 'react-dom';

export interface PortalProps {
  targetId: string;
}

export default function Portal({ children, targetId }: PropsWithChildren<PortalProps>) {
  const [target] = useState(() => {
    return document.getElementById(targetId);
  });

  if (!target) {
    console.debug('Could not find Portal target element with id', target);
    return null;
  }

  return createPortal(children, target);
}
