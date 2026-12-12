'use client';
import { useId, useState } from 'react';
import { cn } from '@/libs/utils/cn';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { Callout } from '@/modules/ui/Callout';
import { EmptyState } from '@/modules/ui/EmptyState';
import { Input } from '@/modules/ui/Input';
import { Modal } from '@/modules/ui/Modal';
import { RadioGroup, type RadioOption } from '@/modules/ui/RadioGroup';
import { fill } from '../format';
import { edgeErrorText, useEdgeText, windowText } from './EdgeText';
import type { EdgeMessages, EdgeMessagesInput } from './messages';
import {
  EDGE_CONFIRM_WINDOW_S, EDGE_DEFAULT_PORT, isValidHost, parsePort, sortEdges,
  type EdgeAttachInput, type EdgeSummary,
} from './types';

export type AttachToEdgeDialogProps = {
  open: boolean;
  /** The unit's name, in the title. */
  unitName: string;
  edges: readonly EdgeSummary[];
  /** The Edges are still loading. */
  loading?: boolean;
  /** Loading the Edges failed. */
  loadError?: string | null;
  /** The confirm window in seconds. Default 300 (5 minutes). */
  confirmWindowSeconds?: number;
  /** Preselected Edge (Try again… keeps the last choice). Default: the first one listed. */
  defaultEdgeId?: string;
  defaultHost?: string;
  defaultPort?: number;
  /** Resolves once the move started; a rejection shows in the dialog in words. */
  onSubmit: (input: EdgeAttachInput) => Promise<void> | void;
  onCancel: () => void;
  messages?: EdgeMessagesInput;
  locale?: string;
};

/**
 * AttachToEdgeDialog — "Attach <unit> to an Edge": the Edges as a radio list (same site first; name, same or another site, attached
 * units, online or offline — an offline Edge can still be chosen), the address the unit dials (prefilled from the chosen Edge's local
 * name, a host name or IP address) and the port (default 8883), and a callout that this is a trial change that undoes itself if the
 * unit is not back within the confirm window. Submits `{ edgeId, host, port }`; busy while it runs, the refusal in words if it fails.
 */
export function AttachToEdgeDialog(props: AttachToEdgeDialogProps) {
  const { m, locale } = useEdgeText(props.messages, props.locale);
  return (
    <Modal open={props.open} onClose={props.onCancel} title={fill(m.attach.title, { unit: props.unitName })} closeLabel={m.common.close} size="lg">
      {props.open && <AttachBody {...props} m={m} locale={locale} />}
    </Modal>
  );
}

function edgeOption(e: EdgeSummary, m: EdgeMessages): RadioOption {
  const site = e.sameSite ? m.attach.sameSite : e.siteName ? fill(m.attach.otherSiteNamed, { site: e.siteName }) : m.attach.otherSite;
  const units = e.units === 1 ? m.attach.unitsOne : fill(m.attach.units, { count: e.units });
  return {
    value: e.id,
    label: e.name,
    hint: [site, units, ...(e.online ? [] : [m.attach.offlineHint])].join(' · '),
    // the RadioGroup draws `icon` in front of the name: the Edge's online / offline badge
    icon: <Badge variant={e.online ? 'success' : 'neutral'} size="sm" dot>{e.online ? m.attach.online : m.attach.offline}</Badge>,
  };
}

type BodyProps = AttachToEdgeDialogProps & { m: EdgeMessages; locale?: string };

/** Loading, a load error or no Edge at all; else the form, mounted once the Edges are there so it starts from them. */
function AttachBody(props: BodyProps) {
  const { loading, loadError, edges, onCancel, m } = props;
  if (loading) return <p className="text-sm text-text-secondary" aria-live="polite">{m.common.loading}</p>;
  if (loadError) {
    return (
      <div className="space-y-4">
        <Callout variant="danger" title={null}>{loadError}</Callout>
        <div className="flex justify-end"><Button variant="ghost" onClick={onCancel}>{m.common.cancel}</Button></div>
      </div>
    );
  }
  if (!edges.length) {
    return (
      <div className="space-y-4">
        <EmptyState title={m.attach.edges} description={m.attach.noEdges} />
        <div className="flex justify-end"><Button variant="ghost" onClick={onCancel}>{m.common.cancel}</Button></div>
      </div>
    );
  }
  return <AttachForm {...props} />;
}

function AttachForm({
  unitName: _unit, edges, confirmWindowSeconds = EDGE_CONFIRM_WINDOW_S, defaultEdgeId, defaultHost, defaultPort,
  onSubmit, onCancel, m, locale,
}: BodyProps) {
  const id = useId();
  const list = sortEdges(edges, locale);
  const first = list.find((e) => e.id === defaultEdgeId) ?? list[0];
  const [edgeId, setEdgeId] = useState<string | undefined>(first?.id);
  const [host, setHost] = useState(defaultHost ?? first?.localName ?? '');
  const [port, setPort] = useState(String(defaultPort ?? first?.port ?? EDGE_DEFAULT_PORT));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = list.find((e) => e.id === edgeId) ?? list[0];

  const choose = (next: string) => {
    const before = list.find((e) => e.id === edgeId);
    const after = list.find((e) => e.id === next);
    // the address follows the Edge while it is still the previous Edge's own name (or empty)
    if (after && (host.trim() === '' || host === (before?.localName ?? ''))) setHost(after.localName ?? '');
    if (after && port === String(before?.port ?? EDGE_DEFAULT_PORT)) setPort(String(after.port ?? EDGE_DEFAULT_PORT));
    setEdgeId(next);
  };

  const hostError = !host.trim() ? m.attach.hostRequired : !isValidHost(host) ? m.attach.hostInvalid : undefined;
  const portValue = parsePort(port);
  const portError = portValue === null ? m.attach.portInvalid : undefined;
  const edgeError = chosen ? undefined : m.attach.edgeRequired;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (hostError || portError || !chosen || portValue === null) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ edgeId: chosen.id, host: host.trim(), port: portValue });
    } catch (err) {
      setError(edgeErrorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="space-y-5" onSubmit={submit} noValidate data-edge-attach-form>
      <RadioGroup
        name={`${id}-edge`}
        legend={m.attach.edges}
        variant="card"
        options={list.map((e) => edgeOption(e, m))}
        value={chosen?.id}
        onChange={choose}
        error={touched ? edgeError : undefined}
        disabled={busy}
      />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <Input
          id={`${id}-host`}
          label={m.attach.host}
          hint={m.attach.hostHint}
          value={host}
          onChange={(e) => setHost(e.target.value)}
          onBlur={() => setTouched(true)}
          error={touched ? hostError : undefined}
          required
          disabled={busy}
          autoComplete="off"
          spellCheck={false}
          inputMode="url"
        />
        <Input
          id={`${id}-port`}
          label={m.attach.port}
          value={port}
          onChange={(e) => setPort(e.target.value)}
          onBlur={() => setTouched(true)}
          error={touched ? portError : undefined}
          required
          disabled={busy}
          inputMode="numeric"
          autoComplete="off"
        />
      </div>
      <Callout variant="info" title={m.attach.infoTitle}>
        {fill(m.attach.info, { window: windowText(confirmWindowSeconds, locale) })}
      </Callout>
      {error && <Callout variant="danger" title={null} role="alert">{error}</Callout>}
      <div className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end')}>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>{m.common.cancel}</Button>
        <Button type="submit" loading={busy} data-edge-attach-submit>{fill(m.attach.submit, { edge: chosen?.name ?? '' })}</Button>
      </div>
    </form>
  );
}
