'use client';
import { cn } from '@/libs/utils/cn';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { KeyedTable, type KeyedTableColumn } from '@/modules/ui/KeyedTable';
import { fill, formatDateTime } from '../format';
import { useEdgeText, useSecondTick } from './EdgeText';
import type { EdgeMessagesInput } from './messages';
import { minutesSeconds, type EdgeUnitRow } from './types';

export type EdgeUnitsTableProps = {
  rows: readonly EdgeUnitRow[];
  /** The unit page's link; with it the unit name is a link. */
  unitHref?: (row: EdgeUnitRow) => string;
  /** Draws the link (a router Link); default a plain `<a>`. */
  renderLink?: (href: string, children: React.ReactNode) => React.ReactNode;
  /** "Detach…" on each row that is not moving; hidden without it (no right to detach). */
  onDetach?: (row: EdgeUnitRow) => void;
  loading?: boolean;
  error?: React.ReactNode;
  onRetry?: () => void;
  /** Fixed "now" (epoch ms) for tests and demos; otherwise a moving row's time ticks once a second. */
  now?: number;
  messages?: EdgeMessagesInput;
  locale?: string;
  className?: string;
};

const linkCls = 'font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus rounded-sm';

/**
 * EdgeUnitsTable — the Edge page's Units tab: each attached unit (a link to its page), its serial, its state (Connected, Moving · m:ss
 * while its confirm window runs, or Accepted, not seen yet: the Edge accepts its serial but it never came through), when it was
 * attached, and "Detach…". The table scrolls sideways on a narrow screen.
 */
export function EdgeUnitsTable({ rows, unitHref, renderLink, onDetach, loading, error, onRetry, now, messages, locale, className }: EdgeUnitsTableProps) {
  const { m, locale: lang } = useEdgeText(messages, locale);
  const anyMoving = rows.some((r) => r.state === 'moving');
  const tick = useSecondTick(anyMoving && now === undefined, now);
  const at = now ?? tick;

  const columns: KeyedTableColumn<EdgeUnitRow>[] = [
    {
      key: 'unit',
      header: m.table.unit,
      render: (r) => {
        const href = unitHref?.(r);
        if (!href) return <span className="font-medium text-text-primary">{r.name}</span>;
        return renderLink ? renderLink(href, r.name) : <a href={href} className={linkCls}>{r.name}</a>;
      },
    },
    { key: 'serial', header: m.table.serial, render: (r) => <span className="whitespace-nowrap font-mono text-xs">{r.serial}</span> },
    {
      key: 'state',
      header: m.table.state,
      render: (r) => {
        if (r.state === 'connected') return <Badge variant="success" dot>{m.table.connected}</Badge>;
        if (r.state === 'accepted') return <Badge variant="neutral">{m.table.accepted}</Badge>;
        const left = r.deadline && at > 0 ? (r.deadline - at) / 1000 : null;
        return (
          <Badge variant="info" dot className="tabular-nums whitespace-nowrap">
            {fill(m.table.moving, { time: left === null ? '–:––' : minutesSeconds(left) })}
          </Badge>
        );
      },
    },
    { key: 'attached', header: m.table.attached, hideBelow: 'sm', render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.attachedAt, { locale: lang })}</span> },
  ];
  if (onDetach) {
    columns.push({
      key: 'actions',
      header: <span className="sr-only">{m.table.actions}</span>,
      align: 'right',
      render: (r) => r.state === 'moving' ? null : (
        <Button variant="ghost" size="sm" onClick={() => onDetach(r)} aria-label={fill(m.table.detachUnit, { unit: r.name })} data-edge-detach={r.unitId}>
          {m.table.detach}
        </Button>
      ),
    });
  }

  return (
    <KeyedTable<EdgeUnitRow>
      columns={columns}
      rows={rows}
      getRowKey={(r) => r.unitId}
      caption={m.table.caption}
      loading={loading}
      error={error}
      onRetry={onRetry}
      emptyText={m.table.empty}
      messages={{ loading: m.common.loading, retry: m.common.retry }}
      className={cn('min-w-0', className)}
    />
  );
}
