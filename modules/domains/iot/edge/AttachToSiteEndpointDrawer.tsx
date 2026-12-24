'use client';
import { useId, useState } from 'react';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { Callout } from '@/modules/ui/Callout';
import { Drawer } from '@/modules/ui/Drawer';
import { EmptyState } from '@/modules/ui/EmptyState';
import { Input } from '@/modules/ui/Input';
import { RadioGroup, type RadioOption } from '@/modules/ui/RadioGroup';
import { Stepper, type StepItem } from '@/modules/ui/Stepper';
import { fill } from '../format';
import { EdgeMoveProgress } from './EdgeMoveProgress';
import { edgeErrorText, useEdgeText, windowText } from './EdgeText';
import type { EdgeMessages, EdgeMessagesInput } from './messages';
import {
  EDGE_CONFIRM_WINDOW_S, EDGE_DEFAULT_PORT, isValidHost, parsePort, sortEdges,
  type EdgeAttachInput, type EdgeLink, type EdgeMove, type EdgeSummary,
} from './types';

/** The value of the "Platform directly" option. */
const DIRECT = '__direct__';

export type AttachToSiteEndpointDrawerProps = {
  open: boolean;
  /** The unit's name or serial, in the subtitle. */
  unitName: string;
  edges: readonly EdgeSummary[];
  /** The endpoints are still loading. */
  loading?: boolean;
  /** Loading the endpoints failed. */
  loadError?: string | null;
  /** The confirm window in seconds. Default 300 (5 minutes). */
  confirmWindowSeconds?: number;
  /** Preselected endpoint (Try again… keeps the last choice). Default: the first one listed. */
  defaultEdgeId?: string;
  defaultHost?: string;
  defaultPort?: number;
  /** Resolves once the move started; a rejection shows in the drawer in words. */
  onSubmit: (input: EdgeAttachInput) => Promise<void> | void;
  onCancel: () => void;
  /**
   * How the unit connects now. With it the drawer offers "Platform directly" too: the current connection (not selectable) for a direct
   * unit; for a unit on an endpoint, choosing it calls `onDetach` (and that endpoint is the current one).
   */
  currentLink?: EdgeLink;
  /** Moves the unit back to direct ("Platform directly" chosen on an attached unit). Without it the option is not offered for it. */
  onDetach?: () => Promise<void> | void;
  /** The platform's address the direct option names (`acme.example.com`). */
  platformHost?: string;
  /**
   * The move running or just ended: the drawer shows it as the Trial step (and Permanent once it is confirmed) in place of the form.
   * Absent or null: the Endpoint step.
   */
  move?: EdgeMove | null;
  /** The unit's link once the move ended (the badge in the progress). */
  moveLink?: EdgeLink;
  /** "Try again…" after a revert. */
  onTryAgain?: () => void;
  /** Fixed "now" (epoch ms) for tests and demos. */
  now?: number;
  messages?: EdgeMessagesInput;
  locale?: string;
};

/**
 * AttachToSiteEndpointDrawer — "Attach to a site endpoint" (phase 88 MQ11.2, D88-40): a side drawer in three steps, Endpoint → Trial →
 * Permanent. Endpoint: the workspace's site endpoints as radio cards (an Edge or a router, its site, the address it answers on, its
 * attached units, "Seen on the same network" when the host knows, online or offline; an offline endpoint can still be chosen) and
 * "Platform directly", the address the unit dials (prefilled from the endpoint) and the port, and "What will happen?" (the accept list,
 * the reconnect, the revert after the confirm window). Trial: the move's progress with its countdown. Permanent: done.
 * `AttachToEdgeDialog` is this drawer under its MQ8.7 name.
 */
export function AttachToSiteEndpointDrawer(props: AttachToSiteEndpointDrawerProps) {
  const { m, locale } = useEdgeText(props.messages, props.locale);
  const move = props.move ?? null;
  const step = !move ? 0 : move.state === 'moving' || move.state === 'reverted' ? 1 : 2;
  const steps: StepItem[] = [
    { label: m.attach.stepEndpoint, state: step === 0 ? 'active' : 'complete' },
    { label: m.attach.stepTrial, state: step === 0 ? 'pending' : step === 1 ? (move?.state === 'reverted' ? 'warning' : 'active') : 'complete' },
    { label: m.attach.stepPermanent, state: step === 2 ? 'complete' : 'pending' },
  ];
  return (
    <Drawer open={props.open} onClose={props.onCancel} title={m.attach.title} closeLabel={m.common.close} className="w-full sm:max-w-[560px]">
      {props.open && (
        <div className="space-y-5" data-site-endpoint-drawer data-step={step}>
          <p className="text-sm text-text-secondary">{fill(m.attach.subtitle, { unit: props.unitName })}</p>
          <Stepper steps={steps} />
          {move ? (
            <EdgeMoveProgress
              embedded move={move} unitName={props.unitName} link={move.state === 'moving' ? undefined : props.moveLink}
              now={props.now} onClose={props.onCancel} onTryAgain={props.onTryAgain} messages={m} locale={locale}
            />
          ) : (
            <Body {...props} m={m} locale={locale} />
          )}
        </div>
      )}
    </Drawer>
  );
}

type BodyProps = AttachToSiteEndpointDrawerProps & { m: EdgeMessages; locale?: string };

/** Loading, a load error or no endpoint at all; else the form, mounted once the endpoints are there so it starts from them. */
function Body(props: BodyProps) {
  const { loading, loadError, edges, onCancel, m } = props;
  const cancel = <div className="flex justify-end"><Button variant="ghost" onClick={onCancel}>{m.common.cancel}</Button></div>;
  if (loading) return <p className="text-sm text-text-secondary" aria-live="polite">{m.common.loading}</p>;
  if (loadError) return <div className="space-y-4"><Callout variant="danger" title={null}>{loadError}</Callout>{cancel}</div>;
  if (!edges.length) return <div className="space-y-4"><EmptyState title={m.kind.endpoint} description={m.attach.noEdges} />{cancel}</div>;
  return <AttachForm {...props} />;
}

function endpointOption(e: EdgeSummary, m: EdgeMessages, current: boolean): RadioOption {
  const site = e.sameSite ? m.attach.sameSite : e.siteName ? fill(m.attach.otherSiteNamed, { site: e.siteName }) : m.attach.otherSite;
  const units = e.units === 1 ? m.attach.unitsOne : fill(m.attach.units, { count: e.units });
  const address = e.localName ? `${e.localName}:${e.port ?? EDGE_DEFAULT_PORT}` : null;
  return {
    value: e.id,
    label: e.name,
    hint: [site, ...(address ? [address] : []), units, ...(e.online ? [] : [m.attach.offlineHint])].join(' · '),
    disabled: current,
    disabledReason: current ? m.attach.current : undefined,
    // the RadioGroup draws `icon` in front of the name: what the endpoint is, the same-network evidence, online / offline
    icon: (
      <span className="inline-flex flex-wrap items-center gap-1.5" data-endpoint-kind={e.kind ?? 'endpoint'}>
        <Badge variant={e.kind === 'router' ? 'info' : 'neutral'} size="sm">{e.kind ? m.kind[e.kind] : m.kind.endpoint}</Badge>
        {e.sameNetwork && <Badge variant="success" size="sm">{m.attach.sameNetwork}</Badge>}
        <Badge variant={e.online ? 'success' : 'neutral'} size="sm" dot>{e.online ? m.attach.online : m.attach.offline}</Badge>
      </span>
    ),
  };
}

function AttachForm({
  edges, confirmWindowSeconds = EDGE_CONFIRM_WINDOW_S, defaultEdgeId, defaultHost, defaultPort, onSubmit, currentLink, onDetach,
  platformHost, onCancel, m, locale,
}: BodyProps) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const currentEdgeId = currentLink?.via === 'edge' ? currentLink.edgeId : undefined;
  const list = sortEdges(edges, locale);
  const choosable = list.filter((e) => e.id !== currentEdgeId);
  const directOffered = !!currentLink && (currentLink.via === 'direct' || !!onDetach);
  const directCurrent = currentLink?.via === 'direct';
  const first = choosable.find((e) => e.id === defaultEdgeId) ?? choosable[0];
  const [choice, setChoice] = useState<string | undefined>(first?.id ?? (directOffered && !directCurrent ? DIRECT : undefined));
  const [host, setHost] = useState(defaultHost ?? first?.localName ?? '');
  const [port, setPort] = useState(String(defaultPort ?? first?.port ?? EDGE_DEFAULT_PORT));
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = choice === DIRECT ? undefined : list.find((e) => e.id === choice);
  const direct = choice === DIRECT;
  const window = windowText(confirmWindowSeconds, locale);
  const fromName = currentLink?.via === 'edge' ? currentLink.edgeName : '';

  const choose = (next: string) => {
    const before = list.find((e) => e.id === choice);
    const after = list.find((e) => e.id === next);
    // the address follows the endpoint while it is still the previous endpoint's own name (or empty)
    if (after && (host.trim() === '' || host === (before?.localName ?? ''))) setHost(after.localName ?? '');
    if (after && port === String(before?.port ?? EDGE_DEFAULT_PORT)) setPort(String(after.port ?? EDGE_DEFAULT_PORT));
    setChoice(next);
  };

  const hostError = direct ? undefined : !host.trim() ? m.attach.hostRequired : !isValidHost(host) ? m.attach.hostInvalid : undefined;
  const portValue = parsePort(port);
  const portError = direct ? undefined : portValue === null ? m.attach.portInvalid : undefined;
  const choiceError = chosen || direct ? undefined : m.attach.edgeRequired;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (choiceError || hostError || portError) return;
    setBusy(true);
    setError(null);
    try {
      if (direct) await onDetach?.();
      else if (chosen && portValue !== null) await onSubmit({ edgeId: chosen.id, host: host.trim(), port: portValue });
    } catch (err) {
      setError(edgeErrorText(m, err));
    } finally {
      setBusy(false);
    }
  };

  const options: RadioOption[] = list.map((e) => endpointOption(e, m, e.id === currentEdgeId));
  if (directOffered) {
    options.push({
      value: DIRECT,
      label: m.attach.direct,
      hint: fill(m.attach.directHint, { platform: platformHost ?? m.attach.directPlatform }),
      disabled: directCurrent,
      disabledReason: directCurrent ? m.attach.current : undefined,
    });
  }
  const name = chosen?.name ?? '';
  const happen = direct
    ? [m.attach.happenDirect, fill(m.attach.happenDirectRevert, { window, edge: fromName })]
    : [fill(m.attach.happenAccept, { edge: name }), fill(m.attach.happenReconnect, { edge: name }), fill(m.attach.happenRevert, { window })];

  return (
    <form className="space-y-5" onSubmit={submit} noValidate data-edge-attach-form>
      <RadioGroup
        name={`${id}-endpoint`}
        legend={m.attach.edges}
        variant="card"
        options={options}
        value={choice}
        onChange={choose}
        error={touched ? choiceError : undefined}
        disabled={busy}
      />
      {!direct && (
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <Input
            id={`${id}-host`} label={m.attach.host} hint={m.attach.hostHint} value={host}
            onChange={(e) => setHost(e.target.value)} onBlur={() => setTouched(true)} error={touched ? hostError : undefined}
            required disabled={busy} autoComplete="off" spellCheck={false} inputMode="url"
          />
          <Input
            id={`${id}-port`} label={m.attach.port} value={port}
            onChange={(e) => setPort(e.target.value)} onBlur={() => setTouched(true)} error={touched ? portError : undefined}
            required disabled={busy} inputMode="numeric" autoComplete="off"
          />
        </div>
      )}
      <Callout variant="info" title={m.attach.infoTitle}>
        <ul className="list-disc space-y-1 ps-5" data-edge-what-happens>{happen.map((h) => <li key={h}>{h}</li>)}</ul>
      </Callout>
      {error && <Callout variant="danger" title={null} role="alert">{error}</Callout>}
      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>{m.common.cancel}</Button>
        <Button type="submit" loading={busy} data-edge-attach-submit>
          {direct ? m.attach.submitDirect : fill(m.attach.submit, { edge: name })}
        </Button>
      </div>
    </form>
  );
}
