'use client';
import { useState } from 'react';
import { Callout } from '@/modules/ui/Callout';
import { ConfirmDialog } from '@/modules/ui/ConfirmDialog';
import { fill } from '../format';
import { edgeErrorText, useEdgeText, windowText } from './EdgeText';
import type { EdgeMessagesInput } from './messages';
import { EDGE_CONFIRM_WINDOW_S } from './types';

export type DetachFromEdgeDialogProps = {
  open: boolean;
  unitName: string;
  /** The confirm window in seconds. Default 300 (5 minutes). */
  confirmWindowSeconds?: number;
  /** Resolves once the move started; a rejection shows in the dialog in words. */
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
  messages?: EdgeMessagesInput;
  locale?: string;
};

/**
 * DetachFromEdgeDialog — "Detach <unit>?": the unit goes back to connecting directly and needs its own internet access for that; a
 * trial too, so if it cannot reach the platform directly within the confirm window it stays on the Edge. Busy while the call runs, the
 * refusal in words if it fails.
 */
export function DetachFromEdgeDialog({ open, unitName, confirmWindowSeconds = EDGE_CONFIRM_WINDOW_S, onConfirm, onCancel, messages, locale }: DetachFromEdgeDialogProps) {
  const { m, locale: lang } = useEdgeText(messages, locale);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const confirm = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await onConfirm();
    } catch (e) {
      setError(edgeErrorText(m, e));
    } finally {
      setBusy(false);
    }
  };
  const cancel = () => { setError(undefined); onCancel(); };

  return (
    <ConfirmDialog
      open={open}
      tone="warning"
      title={fill(m.detach.title, { unit: unitName })}
      message={fill(m.detach.body, { unit: unitName })}
      details={<Callout variant="info" title={null}>{fill(m.detach.info, { window: windowText(confirmWindowSeconds, lang) })}</Callout>}
      confirmLabel={m.detach.confirm}
      cancelLabel={m.common.cancel}
      closeLabel={m.common.close}
      busy={busy}
      error={error}
      onConfirm={() => { void confirm(); }}
      onCancel={cancel}
    />
  );
}
