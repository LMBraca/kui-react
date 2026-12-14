'use client';
import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowUpRightFromSquare, faCircleNodes } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { Card } from '@/modules/ui/Card';
import { fill, formatRelative } from '../format';
import { edgeErrorText, useEdgeText, useSecondTick } from './EdgeText';
import type { EdgeMessagesInput } from './messages';
import { minutesSeconds, type SiteChildAgent, type SiteChildChange, type SiteChildFirmware, type SiteSettingsTrial } from './types';

const linkCls = 'font-medium font-mono text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus rounded-sm';

type TextProps = { messages?: EdgeMessagesInput; locale?: string; className?: string };

export type ManagedByEndpointMarkProps = TextProps & {
  agent: SiteChildAgent;
  /** The endpoint's page; with it its name is a link. */
  endpointHref?: string;
  renderLink?: (href: string, children: React.ReactNode) => React.ReactNode;
};

/**
 * ManagedByEndpointMark — the header mark of a field device the endpoint manages for it (phase 88 MQ11.2, D88-41): "Managed by its
 * router" (or "… site endpoint" when the endpoint is not known to be a router) and "Via <endpoint>", a link to the endpoint's page.
 */
export function ManagedByEndpointMark({ agent, endpointHref, renderLink, messages, locale, className }: ManagedByEndpointMarkProps) {
  const { m } = useEdgeText(messages, locale);
  const name = <span>{agent.endpointName}</span>;
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-sm', className)} data-site-agent-mark={agent.endpointId}>
      <Badge variant="info" className="gap-1.5">
        <FontAwesomeIcon icon={faCircleNodes} className="h-3 w-3" aria-hidden="true" />
        {agent.endpointKind === 'router' ? m.child.managedByRouter : m.child.managedByEndpoint}
      </Badge>
      <span className="text-text-secondary">
        {m.child.via}{' '}
        {endpointHref ? (renderLink ? renderLink(endpointHref, name) : <a href={endpointHref} className={linkCls}>{name}</a>) : <span className="font-mono text-text-primary">{agent.endpointName}</span>}
      </span>
    </span>
  );
}

export type SettingsTrialBannerProps = TextProps & {
  trial: SiteSettingsTrial;
  /** Who writes the previous value back (the router's name). */
  endpointName: string;
  /** "Confirm"; hidden without it (the endpoint confirms by itself). */
  onConfirm?: () => Promise<void> | void;
  /** "Revert"; hidden without it. */
  onRevert?: () => Promise<void> | void;
  /** Fixed "now" (epoch ms) for tests and demos; otherwise it ticks once a second. */
  now?: number;
};

/**
 * SettingsTrialBanner — a settings change on trial on a field device (D88-41: the endpoint reverts it by its own timer when it is not
 * confirmed): "Change on trial · m:ss left", what changed, who writes the old value back, and Confirm / Revert when the host offers them.
 */
export function SettingsTrialBanner({ trial, endpointName, onConfirm, onRevert, now, messages, locale, className }: SettingsTrialBannerProps) {
  const { m } = useEdgeText(messages, locale);
  const tick = useSecondTick(now === undefined, now);
  const at = now ?? tick;
  const [busy, setBusy] = useState<'confirm' | 'revert' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const left = at > 0 ? (trial.deadline - at) / 1000 : null;
  const ended = left !== null && left <= 0;
  const run = async (which: 'confirm' | 'revert', fn?: () => Promise<void> | void) => {
    if (!fn) return;
    setBusy(which);
    setError(null);
    try { await fn(); } catch (e) { setError(edgeErrorText(m, e)); } finally { setBusy(null); }
  };
  return (
    <div
      role="status"
      className={cn('flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3', className)}
      data-site-trial
    >
      <div className="flex min-w-0 flex-col gap-1">
        <strong className="text-sm font-semibold text-text-primary tabular-nums">
          {ended ? m.child.trialEnded : fill(m.child.trialTitle, { time: left === null ? '–:––' : minutesSeconds(left) })}
        </strong>
        <span className="text-sm text-text-secondary">
          {[trial.summary, fill(m.child.trialBody, { endpoint: endpointName })].filter(Boolean).join('. ')}
        </span>
        {error && <span className="text-sm text-error" role="alert">{error}</span>}
      </div>
      {(onConfirm || onRevert) && !ended && (
        <div className="flex gap-2">
          {onRevert && <Button variant="outline" size="sm" loading={busy === 'revert'} disabled={!!busy} onClick={() => void run('revert', onRevert)}>{m.child.revert}</Button>}
          {onConfirm && <Button size="sm" loading={busy === 'confirm'} disabled={!!busy} onClick={() => void run('confirm', onConfirm)}>{m.child.confirm}</Button>}
        </div>
      )}
    </div>
  );
}

export type AgentChildCardsProps = TextProps & {
  /**
   * The child's own page (D88-43 b): `registered` true with the panel's address when the router's administrator registered one, false
   * when none is, absent when the host does not know.
   */
  ownPage?: { registered: boolean; address?: string };
  /** "Open remotely" (the remote access of this child); hidden without it or without a registered page. */
  onOpenRemotely?: () => void;
  firmware: SiteChildFirmware;
  changes: readonly SiteChildChange[];
  now?: number;
};

/**
 * AgentChildCards — the side cards of a field device's page managed by its endpoint (MQ11.2): Own page (the interface the router's
 * administrator registered, its address not changeable from the platform, "Open remotely"), Firmware (no updater on the router for this
 * model, or waves through it) and Recent changes (each with on trial / when it applied / changed on the router's page).
 */
export function AgentChildCards({ ownPage, onOpenRemotely, firmware, changes, now, messages, locale, className }: AgentChildCardsProps) {
  const { m, locale: lang } = useEdgeText(messages, locale);
  const stateText = (c: SiteChildChange) => {
    if (c.state === 'trial') return <span className="shrink-0 whitespace-nowrap text-warning">{m.child.onTrial}</span>;
    const when = c.at ? formatRelative(c.at, { locale: lang, now }) : '';
    return <span className="shrink-0 whitespace-nowrap text-text-secondary">{when}</span>;
  };
  return (
    <aside className={cn('flex min-w-0 flex-col gap-4', className)} data-site-agent-cards>
      {ownPage !== undefined && (
        <Card density="compact" title={m.child.ownPageTitle}>
          <div className="flex flex-col gap-3">
            <p className="text-sm text-text-secondary">
              {!ownPage.registered ? m.child.ownPageNone : ownPage.address ? fill(m.child.ownPageBody, { address: ownPage.address }) : m.child.ownPageBodyNoAddress}
            </p>
            {ownPage.registered && onOpenRemotely && (
              <Button variant="outline" size="sm" onClick={onOpenRemotely} iconLeft={<FontAwesomeIcon icon={faArrowUpRightFromSquare} className="h-3 w-3" aria-hidden="true" />} data-site-open-remotely>
                {m.child.openRemotely}
              </Button>
            )}
          </div>
        </Card>
      )}
      {firmware !== 'none' && (
        <Card density="compact" title={m.child.firmwareTitle}>
          <p className="text-sm text-text-secondary">{firmware === 'no_updater' ? m.child.firmwareNoUpdater : m.child.firmwareWave}</p>
        </Card>
      )}
      <Card density="compact" title={m.child.changesTitle}>
        {changes.length ? (
          <ul className="flex flex-col gap-2.5 text-sm">
            {changes.map((c) => (
              <li key={c.id} className="flex justify-between gap-3" data-site-change={c.state}>
                <span className="min-w-0 text-text-primary">{c.label}</span>
                {stateText(c)}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-text-secondary">{m.child.changesEmpty}</p>}
      </Card>
    </aside>
  );
}
