// Modal opened and closed 20 times through the consumer path (ModalProvider + ModalRoot, ModalService.open/closeEv),
// plan 02 §5. The 20 cycles run back to back: each open waits for the dialog to be inserted and each close for it to
// be removed (MutationObserver stamps), without waiting for frames in between. Measured on the control, a version that
// waited one painted frame per open shifted by about 20 % between rounds of identical code (short bursts with idle
// frames in between, the load the OS moves between core types), and its painted time only counted frames.
//   cyclesActualMs  — Profiler actualDuration summed over the 20 cycles (render work only);
//   openToDialogMs  — sum over the 20 opens of open() → dialog inserted in the DOM;
//   cyclesWallMs    — the 20 cycles end to end, wall clock;
//   retainedNodes   — elements in the document after the 20 cycles (and three frames) minus before; 0 = nothing left.
import { Button } from '@rankingcoach/vanguard/Button';
import { Input } from '@rankingcoach/vanguard/Input';
import { Modal, ModalProvider, ModalRoot, ModalService } from '@rankingcoach/vanguard/Modal';
import { Text } from '@rankingcoach/vanguard/Text';
import { frames, ProfiledRoot, scenario, stampWhen } from './harness';
const CYCLES = 20;
const dialog = () => document.querySelector('[role="dialog"][aria-label="Perf modal"]');
const elementCount = () => document.getElementsByTagName('*').length;
const Content = () => (<Modal aria-label={'Perf modal'} onClose={() => undefined}>
    <Text>{'A modal with a few Vanguard parts inside.'}</Text>
    <Input label={'Name'} defaultValue={'value'}/>
    <Button>{'Save'}</Button>
  </Modal>);
scenario('modal-20', {
    setup: async () => {
        const r = new ProfiledRoot();
        r.renderSync(<ModalProvider>
        <ModalRoot />
      </ModalProvider>);
        await frames(2);
        return r;
    },
    run: async (r) => {
        await frames(2);
        const before = elementCount();
        r.reset();
        let openToDialogMs = 0;
        const t0 = performance.now();
        for (let i = 0; i < CYCLES; i++) {
            const inserted = stampWhen(() => !!dialog(), 'dialog open');
            const t = performance.now();
            const id = ModalService.open(<Content />);
            openToDialogMs += (await inserted) - t;
            const removed = stampWhen(() => !dialog(), 'dialog closed');
            await ModalService.closeEv(id, { isOk: false });
            await removed;
        }
        const cyclesWallMs = performance.now() - t0;
        await frames(3);
        const cyclesActualMs = r.actual;
        const retainedNodes = elementCount() - before;
        return { cyclesActualMs, openToDialogMs, cyclesWallMs, retainedNodes };
    },
    teardown: async (r) => {
        r.dispose();
    },
});
