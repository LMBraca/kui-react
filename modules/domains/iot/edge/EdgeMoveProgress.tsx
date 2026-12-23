'use client';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Button } from '@/modules/ui/Button';
import { Callout } from '@/modules/ui/Callout';
import { Card } from '@/modules/ui/Card';
import { Countdown } from '@/modules/ui/Countdown';
import { Progress } from '@/modules/ui/Progress';
import { Stepper, type StepItem, type StepState } from '@/modules/ui/Stepper';
import { fill } from '../format';
import { EdgeConnectionBadge } from './EdgeConnectionBadge';
import { useEdgeText, useSecondTick, windowText } from './EdgeText';
import type { EdgeMessages, EdgeMessagesInput } from './messages';
import { EDGE_DEFAULT_PORT, type EdgeLink, type EdgeMove } from './types';

export type EdgeMoveProgressProps = {
  move: EdgeMove;
  unitName: string;
  /** The unit's link once the move ended (the badge under "attached"); default: what the move says. */
  link?: EdgeLink;
  /** Fixed "now" (epoch ms) for tests and deterministic demos; otherwise the card ticks once a second while moving. */
  now?: number;
  /** "Try again…" after a revert (reopens the dialog). Hidden without it. */
  onTryAgain?: () => void;
  /** "Close" once the move ended. Hidden without it. */
  onClose?: () => void;
  /** Drop the card frame (inside a dialog). */
  embedded?: boolean;
  messages?: EdgeMessagesInput;
  locale?: string;
  className?: string;
};

/**
 * EdgeMoveProgress — one card for a unit moving onto an Edge (`attach`) or back to direct (`detach`). `moving`: the steps (Edge told to
 * accept the unit, endpoint sent, waiting for the unit to come back the new way, confirmed), a countdown to the revert deadline and a
 * bar over the confirm window. `attached` / `detached`: done, with the new connection badge. `reverted`: the unit did not come back in
 * time and went back by itself (attach: to direct; detach: it stays on the Edge), with what to check and "Try again…".
 */
export function EdgeMoveProgress({ move, unitName, link, now, onTryAgain, onClose, embedded = false, messages, locale, className }: EdgeMoveProgressProps) {
  const { m, locale: lang } = useEdgeText(messages, locale);
  const moving = move.state === 'moving';
  const tick = useSecondTick(moving && now === undefined, now);
  const at = now ?? tick;
  const attach = move.direction === 'attach';
  const vars = { unit: unitName, edge: move.edgeName };
  const windowS = Math.max(1, Math.round((move.deadline - move.startedAt) / 1000));

  let title: string;
  let body: React.ReactNode;
  if (moving) {
    title = fill(attach ? m.progress.attachTitle : m.progress.detachTitle, vars);
    const total = move.deadline - move.startedAt;
    // before the first client tick (`at` 0) the bar starts empty
    const value = at > 0 && total > 0 ? Math.min(100, Math.max(0, ((at - move.startedAt) / total) * 100)) : 0;
    body = (
      <div className="space-y-4">
        <Stepper orientation="vertical" steps={movingSteps(move, m)} />
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
            <span className="text-text-secondary">{attach ? m.progress.revertsIn : fill(m.progress.stays, vars)}</span>
            <Countdown endsAt={move.deadline} now={now} showSeconds size="sm" locale={lang} />
          </div>
          <Progress value={value} size="sm" label={`${m.progress.window}: ${windowText(windowS, lang)}`} />
        </div>
      </div>
    );
  } else if (move.state === 'reverted') {
    title = fill(attach ? m.progress.revertedTitle : m.progress.revertedDetachTitle, vars);
    const checks = attach
      ? [fill(m.progress.checkResolves, { host: move.host ?? '' }), fill(m.progress.checkEdge, vars), fill(m.progress.checkPort, { port: move.port ?? EDGE_DEFAULT_PORT })]
      : [m.progress.checkInternet];
    body = (
      <div className="space-y-3">
        <p className="text-sm text-text-primary">{fill(attach ? m.progress.revertedBody : m.progress.revertedDetachBody, { ...vars, window: windowText(windowS, lang) })}</p>
        <Callout variant="warning" title={m.progress.checkTitle}>
          <ul className="list-disc space-y-1 ps-5">{checks.map((c) => <li key={c}>{c}</li>)}</ul>
        </Callout>
        <EdgeConnectionBadge link={link ?? (attach ? { via: 'direct' } : { via: 'edge', edgeId: move.edgeId, edgeName: move.edgeName })} messages={m} />
      </div>
    );
  } else {
    title = fill(attach ? m.progress.attachedTitle : m.progress.detachedTitle, vars);
    body = (
      <div className="space-y-3">
        <p className="text-sm text-text-primary">{fill(attach ? m.progress.attachedBody : m.progress.detachedBody, vars)}</p>
        <EdgeConnectionBadge link={link ?? (attach ? { via: 'edge', edgeId: move.edgeId, edgeName: move.edgeName } : { via: 'direct' })} messages={m} />
      </div>
    );
  }

  const ended = !moving;
  const actions = ended && (onTryAgain || onClose) ? (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      {onClose && <Button variant={move.state === 'reverted' ? 'ghost' : 'primary'} onClick={onClose}>{m.common.close}</Button>}
      {move.state === 'reverted' && onTryAgain && <Button onClick={onTryAgain}>{m.progress.tryAgain}</Button>}
    </div>
  ) : null;

  const icon = move.state === 'reverted' ? faTriangleExclamation : ended ? faCircleCheck : null;
  const heading = (
    <h3 className="flex items-start gap-2 text-base font-semibold text-text-primary">
      {icon && <FontAwesomeIcon icon={icon} aria-hidden="true" className={cn('mt-0.5 h-4 w-4 shrink-0', move.state === 'reverted' ? 'text-warning' : 'text-success')} />}
      <span className="min-w-0">{title}</span>
    </h3>
  );
  const content = (
    <div className="space-y-4" aria-live="polite" aria-busy={moving}>
      {heading}
      {body}
      {actions}
    </div>
  );

  const data = { 'data-edge-move': move.state, 'data-edge-direction': move.direction };
  if (embedded) return <div className={cn('min-w-0', className)} {...data}>{content}</div>;
  return (
    <Card variant="outline" density="compact" className={cn('min-w-0', className)} {...data}>
      {content}
    </Card>
  );
}

function movingSteps(move: EdgeMove, m: EdgeMessages): StepItem[] {
  const raw: Array<{ label: string; done: boolean }> = move.direction === 'attach'
    ? [
        { label: m.progress.stepAccept, done: move.edgeAccepted !== false },
        { label: m.progress.stepEndpoint, done: move.endpointSent !== false },
        { label: m.progress.stepWaitEdge, done: false },
        { label: m.progress.stepConfirmed, done: false },
      ]
    : [
        { label: m.progress.stepDirectEndpoint, done: move.endpointSent !== false },
        { label: m.progress.stepWaitDirect, done: false },
        { label: m.progress.stepConfirmed, done: false },
      ];
  let current = false;
  return raw.map(({ label, done }) => {
    let state: StepState = 'pending';
    if (done && !current) state = 'complete';
    else if (!current) { state = 'active'; current = true; }
    return { label, state, description: state === 'active' ? m.progress.stepCurrent : undefined };
  });
}
