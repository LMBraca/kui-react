'use client';
import { useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLink } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { Card } from '@/modules/ui/Card';
import { DataTable } from '@/modules/ui/Table/DataTable';
import type { Column, DataTableFilterField, DataTableRowAction } from '@/modules/ui/Table/types';
import { fill, formatRelative } from '../format';
import { useEdgeText, useSecondTick } from './EdgeText';
import type { EdgeMessages, EdgeMessagesInput } from './messages';
import { minutesSeconds, type SiteChildRow, type SiteEndpointKind, type SiteEndpointOverview } from './types';

export type SiteEndpointViewProps = {
  /** The summary cards; null while loading. */
  overview: SiteEndpointOverview | null;
  rows: readonly SiteChildRow[];
  /** What the endpoint is (a router words a field device's settings "Via the router"). */
  endpointKind?: SiteEndpointKind;
  loading?: boolean;
  error?: React.ReactNode;
  onRetry?: () => void;
  /** A child's page; with it the name is a link. */
  deviceHref?: (row: SiteChildRow) => string;
  /** Draws the link (a router Link); default a plain `<a>`. */
  renderLink?: (href: string, children: React.ReactNode) => React.ReactNode;
  /** "Open" in the Own page column (the remote access of that child). Without it the column only says whether there is a page. */
  onOpenPage?: (row: SiteChildRow) => void;
  /** "Attach a unit" in the table's header. Hidden without it. */
  onAttach?: () => void;
  /** "Detach…" in a unit row's actions (not while it moves). Hidden without it (no right to detach). */
  onDetach?: (row: SiteChildRow) => void;
  /** Fixed "now" (epoch ms) for tests and demos; otherwise a running trial ticks once a second. */
  now?: number;
  /** The table's id for the saved column choice. Default `iot.site-endpoint.children`. */
  tableId?: string;
  messages?: EdgeMessagesInput;
  locale?: string;
  className?: string;
};

type Row = SiteChildRow & Record<string, unknown>;

const linkCls = 'font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus rounded-sm';
const dash = <span className="text-text-secondary" aria-hidden="true">—</span>;
// a unit wears the secondary (violet) tone of the site endpoint badges; a step toward the primary text keeps 4.5:1 in light and dark
const unitTone = 'bg-secondary/15 text-[color-mix(in_srgb,var(--secondary)_70%,var(--text-primary))]';

/**
 * SiteEndpointView — a site endpoint's Site tab (phase 88 MQ11.2; an Edge or a router that announces `edge`): three summary cards
 * (attached units, field devices it manages for them, its local endpoint) and one DataTable of everything managed through it: the device
 * (name or serial with its model line, a link to its page), its kind (Unit / Field device), how it is connected, where its settings stand
 * (Managed, Via the router, Awaiting confirmation with the trial's countdown), firmware (Wave-ready, No updater), its own page (Open, Not
 * registered) and its status; search, Kind and Status filters, sortable columns, the column chooser, selection and pages. A unit row can
 * be detached; "Attach a unit" sits in the table's header.
 */
export function SiteEndpointView({
  overview, rows, endpointKind, loading, error, onRetry, deviceHref, renderLink, onOpenPage, onAttach, onDetach, now,
  tableId = 'iot.site-endpoint.children', messages, locale, className,
}: SiteEndpointViewProps) {
  const { m, locale: lang } = useEdgeText(messages, locale);
  const trial = rows.some((r) => r.settings.state === 'awaiting');
  const tick = useSecondTick(trial && now === undefined, now);
  const at = now ?? tick;

  const columns = useMemo((): Column<Row>[] => [
    {
      key: 'name',
      header: m.site.device,
      sortable: true,
      hideable: false,
      sortValue: (r) => r.name.toLowerCase(),
      searchValue: (r) => [r.name, r.serial ?? '', r.detail ?? ''].join(' '),
      render: (r) => {
        const href = deviceHref?.(r);
        const mono = !!r.serial && r.serial === r.name;
        const label = <span className={cn(mono && 'whitespace-nowrap font-mono')}>{r.name}</span>;
        return (
          <div className="flex min-w-0 flex-col gap-0.5">
            {href ? (renderLink ? renderLink(href, label) : <a href={href} className={linkCls}>{label}</a>) : <span className="font-medium text-text-primary">{label}</span>}
            {r.detail && <span className="text-xs text-text-secondary">{r.detail}</span>}
          </div>
        );
      },
    },
    {
      key: 'kind',
      header: m.site.kind,
      sortable: true,
      sortValue: (r) => r.kind,
      render: (r) => r.kind === 'unit'
        ? <Badge size="sm" className={unitTone}>{m.kind.unit}</Badge>
        : <Badge size="sm" variant="info">{m.kind.field}</Badge>,
    },
    { key: 'connection', header: m.site.connection, hideBelow: 'md', render: (r) => (r.connection ? <span className="whitespace-nowrap">{r.connection}</span> : dash) },
    {
      key: 'settings',
      header: m.site.settings,
      sortable: true,
      sortValue: (r) => ({ awaiting: 0, managed: 1, via_endpoint: 2, none: 3 })[r.settings.state],
      render: (r) => settingsCell(r, m, endpointKind, at),
    },
    {
      key: 'firmware',
      header: m.site.firmware,
      hideBelow: 'md',
      render: (r) => r.firmware === 'wave'
        ? <Badge size="sm" variant="success">{m.site.fwWave}</Badge>
        : r.firmware === 'no_updater' ? <span className="text-sm text-text-secondary">{m.site.fwNoUpdater}</span> : dash,
    },
    {
      key: 'ownPage',
      header: m.site.ownPage,
      hideBelow: 'sm',
      render: (r) => {
        if (r.ownPage === 'not_registered') return <span className="text-sm text-text-secondary">{m.site.notRegistered}</span>;
        if (r.ownPage !== 'open') return dash;
        return onOpenPage
          ? <button type="button" className={linkCls} onClick={() => onOpenPage(r)} data-site-open-page={r.deviceId}>{m.site.open}</button>
          : <span className="text-sm">{m.site.open}</span>;
      },
    },
    {
      key: 'status',
      header: m.site.status,
      sortable: true,
      sortValue: (r) => ({ moving: 0, online: 1, offline: 2 })[r.status],
      render: (r) => statusCell(r, m, lang, at),
    },
  ], [m, deviceHref, renderLink, onOpenPage, endpointKind, at, lang]);

  const filterFields = useMemo((): DataTableFilterField<Row>[] => [
    {
      id: 'kind', label: m.site.kind, type: 'select', placement: 'toolbar', placeholder: m.site.allKinds,
      options: [{ value: 'unit', label: m.kind.unit }, { value: 'field', label: m.kind.field }],
      match: (r, v) => !v || r.kind === v,
    },
    {
      id: 'status', label: m.site.status, type: 'select', placement: 'toolbar', placeholder: m.site.allStatuses,
      options: [{ value: 'online', label: m.site.online }, { value: 'offline', label: m.site.offline }, { value: 'moving', label: m.site.moving }],
      match: (r, v) => !v || r.status === v,
    },
  ], [m]);

  const rowActions = useMemo((): DataTableRowAction<Row>[] | undefined => onDetach ? [{
    id: 'detach',
    label: m.table.detach,
    onClick: (r) => onDetach(r),
    hidden: (r) => r.kind !== 'unit' || r.status === 'moving',
  }] : undefined, [onDetach, m]);

  return (
    <div className={cn('min-w-0 space-y-5', className)} data-site-endpoint-view>
      <section className="grid gap-4 sm:grid-cols-3" aria-label={m.site.tab}>
        <SummaryCard label={m.site.unitsCard} value={overview ? String(overview.units) : '–'} hint={m.site.unitsHint} />
        <SummaryCard label={m.site.fieldCard} value={overview ? String(overview.fieldDevices) : '–'} hint={m.site.fieldHint} />
        <SummaryCard
          label={m.site.localCard}
          value={!overview?.local ? m.site.localUnknown : overview.local.state === 'open' ? m.site.localOpen : m.site.localClosed}
          tone={overview?.local?.state === 'open' ? 'success' : undefined}
          small
          hint={[overview?.local?.address, overview?.local?.certDaysLeft !== undefined ? fill(m.site.localCert, { days: overview.local.certDaysLeft }) : null].filter(Boolean).join(' · ') || undefined}
          mono
        />
      </section>
      <DataTable<Row>
        mode="paginated"
        title={m.site.title}
        caption={m.site.caption}
        headerActions={onAttach ? (
          <Button size="sm" onClick={onAttach} iconLeft={<FontAwesomeIcon icon={faLink} className="h-3 w-3" aria-hidden="true" />} data-site-attach>
            {m.site.attachUnit}
          </Button>
        ) : undefined}
        columns={columns}
        rows={rows as Row[]}
        rowId={(r) => r.deviceId}
        searchPlaceholder={m.site.search}
        filterFields={filterFields}
        columnChooser
        tableId={tableId}
        selectable
        rowSelectLabel={(r) => r.name}
        rowActions={rowActions}
        defaultSort={[{ key: 'name', dir: 'asc' }]}
        loading={loading}
        error={error ?? undefined}
        onRetry={onRetry}
        emptyMessage={m.site.empty}
        messages={{ loading: m.common.loading, retry: m.common.retry }}
      />
      <p className="max-w-3xl text-sm text-text-secondary">{m.site.note}</p>
    </div>
  );
}

function SummaryCard({ label, value, hint, tone, small, mono }: { label: string; value: string; hint?: string; tone?: 'success'; small?: boolean; mono?: boolean }) {
  return (
    <Card density="compact" className="min-w-0">
      <div className="flex flex-col gap-1.5">
        <span className="text-sm text-text-secondary">{label}</span>
        <strong className={cn('font-semibold text-text-primary', small ? 'text-lg' : 'text-3xl tabular-nums', tone === 'success' && 'text-success')}>{value}</strong>
        {hint && <span className={cn('text-sm text-text-secondary', mono && 'break-all')}>{hint}</span>}
      </div>
    </Card>
  );
}

function settingsCell(r: SiteChildRow, m: EdgeMessages, kind: SiteEndpointKind | undefined, at: number) {
  const s = r.settings;
  if (s.state === 'managed') return <Badge size="sm" variant="success">{m.site.managed}</Badge>;
  if (s.state === 'via_endpoint') return <Badge size="sm" variant="info">{kind === 'router' ? m.site.viaRouter : m.site.viaEndpoint}</Badge>;
  if (s.state === 'awaiting') {
    const left = at > 0 ? (s.deadline - at) / 1000 : null;
    return (
      <Badge size="sm" variant="warning" dot className="whitespace-nowrap tabular-nums" data-site-awaiting={r.deviceId}>
        {fill(m.site.awaiting, { time: left === null ? '–:––' : minutesSeconds(left) })}
      </Badge>
    );
  }
  return dash;
}

function statusCell(r: SiteChildRow, m: EdgeMessages, locale: string | undefined, at: number) {
  if (r.status === 'moving') return <Badge size="sm" variant="warning" dot>{m.site.moving}</Badge>;
  if (r.status === 'online') return <Badge size="sm" variant="success" dot>{r.kind === 'field' ? m.site.reading : m.site.online}</Badge>;
  if (r.lastSeenAt) {
    return <Badge size="sm" variant="neutral">{fill(m.site.lastData, { ago: formatRelative(r.lastSeenAt, { locale, now: at > 0 ? at : undefined }) })}</Badge>;
  }
  return <Badge size="sm" variant="neutral">{m.site.offline}</Badge>;
}
