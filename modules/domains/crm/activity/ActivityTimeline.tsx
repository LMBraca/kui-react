'use client';
import { useMemo, useState } from 'react';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '@/libs/utils/cn';
import { Badge } from '@/modules/ui/Badge';
import { Timeline, type TimelineItem, type TimelineSurface } from '@/modules/ui/Timeline';
import {
  CRM_ACTIVITY_ICON,
  CRM_ACTIVITY_TONE,
  DEFAULT_CRM_ACTIVITY_KIND_LABELS,
  type CrmActivityKindLabels,
} from './activityKinds';
import { fillCrmText } from '../format';
import type { CrmActivity, CrmActivityKind, CrmCallOutcome } from '../types';

export type ActivityTimelineMessages = {
  title: string;
  /** Accessible name of the kind filter. */
  filter: string;
  all: string;
  empty: string;
  /** Shown while the filter hides everything: `{kinds}`. */
  emptyFiltered: string;
  loadMore: string;
  /** `{actor}` */
  by: string;
  open: string;
  reached: string;
  no_answer: string;
  left_message: string;
  wrong_number: string;
};

export const DEFAULT_ACTIVITY_TIMELINE_MESSAGES: ActivityTimelineMessages = {
  title: 'Timeline',
  filter: 'Show kinds',
  all: 'All',
  empty: 'Nothing on the timeline yet.',
  emptyFiltered: 'No {kinds} on the timeline.',
  loadMore: 'Load older',
  by: 'by {actor}',
  open: 'Open',
  reached: 'Reached',
  no_answer: 'No answer',
  left_message: 'Left a message',
  wrong_number: 'Wrong number',
};

const OUTCOME_VARIANT: Record<CrmCallOutcome, 'success' | 'warning' | 'neutral' | 'error'> = {
  reached: 'success', no_answer: 'warning', left_message: 'neutral', wrong_number: 'error',
};

export type ActivityTimelineProps = {
  activities: CrmActivity[];
  /** The kinds the filter offers; default: the kinds present in `activities`, in their canonical order. */
  kinds?: CrmActivityKind[];
  /** Controlled filter (empty = all). */
  selectedKinds?: CrmActivityKind[];
  defaultSelectedKinds?: CrmActivityKind[];
  onSelectedKindsChange?: (kinds: CrmActivityKind[]) => void;
  /** Hides the heading (the page has its own). */
  hideTitle?: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  locale?: string;
  timeZone?: string;
  surface?: TimelineSurface;
  kindLabels?: Partial<CrmActivityKindLabels>;
  messages?: Partial<ActivityTimelineMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children'>;

const KIND_ORDER = Object.keys(CRM_ACTIVITY_ICON) as CrmActivityKind[];

/**
 * ActivityTimeline — one timeline per customer: activities (notes, tasks, calls, meetings, e-mails, SMS) and the
 * events other plugins write (orders, payments, shipments, cases, consent), on `modules/ui` Timeline with a filter by
 * kind (toggle buttons, several at once; none pressed = all).
 */
export function ActivityTimeline({
  activities,
  kinds,
  selectedKinds,
  defaultSelectedKinds,
  onSelectedKindsChange,
  hideTitle = false,
  hasMore,
  loadingMore,
  onLoadMore,
  locale = 'en-US',
  timeZone,
  surface = 'raised',
  kindLabels,
  messages,
  className,
  ...rest
}: ActivityTimelineProps) {
  const m = { ...DEFAULT_ACTIVITY_TIMELINE_MESSAGES, ...messages };
  const labels = { ...DEFAULT_CRM_ACTIVITY_KIND_LABELS, ...kindLabels };
  const [own, setOwn] = useState<CrmActivityKind[]>(defaultSelectedKinds ?? []);
  const selected = selectedKinds ?? own;

  const offered = useMemo(() => {
    if (kinds) return kinds;
    const present = new Set(activities.map((a) => a.kind));
    return KIND_ORDER.filter((k) => present.has(k));
  }, [kinds, activities]);

  function setSelected(next: CrmActivityKind[]) {
    if (selectedKinds === undefined) setOwn(next);
    onSelectedKindsChange?.(next);
  }

  function toggle(kind: CrmActivityKind) {
    setSelected(selected.includes(kind) ? selected.filter((k) => k !== kind) : [...selected, kind]);
  }

  const shown = selected.length === 0 ? activities : activities.filter((a) => selected.includes(a.kind));

  const items: TimelineItem[] = shown.map((a) => ({
    id: a.id,
    at: a.at,
    icon: <FontAwesomeIcon icon={CRM_ACTIVITY_ICON[a.kind]} className="h-3.5 w-3.5" />,
    tone: CRM_ACTIVITY_TONE[a.kind],
    title: (
      <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
        <span className="font-medium">{a.title}</span>
        {a.actor && <span className="text-xs text-text-secondary">{fillCrmText(m.by, { actor: a.actor })}</span>}
      </span>
    ),
    body: a.body ? <p className="whitespace-pre-line">{a.body}</p> : undefined,
    meta: (
      <span className="inline-flex items-center gap-1.5">
        <Badge variant="neutral" size="sm">{labels[a.kind]}</Badge>
        {a.outcome && <Badge variant={OUTCOME_VARIANT[a.outcome]} size="sm">{m[a.outcome]}</Badge>}
        {a.source && <span className="text-xs text-text-secondary">{a.source}</span>}
        {a.href && (
          <a
            href={a.href}
            className="text-xs text-primary-hover hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {m.open}
          </a>
        )}
      </span>
    ),
  }));

  const emptyMessage =
    activities.length > 0 && selected.length > 0
      ? fillCrmText(m.emptyFiltered, { kinds: selected.map((k) => labels[k]).join(', ') })
      : m.empty;

  return (
    <section aria-label={m.title} className={cn('crm-activity-timeline space-y-3', className)} {...rest}>
      {!hideTitle && <h3 className="text-base font-semibold text-text-primary">{m.title}</h3>}
      {offered.length > 1 && (
        <div role="group" aria-label={m.filter} className="flex flex-wrap gap-1.5" data-part="kind-filter">
          <FilterChip pressed={selected.length === 0} onClick={() => setSelected([])}>{m.all}</FilterChip>
          {offered.map((kind) => (
            <FilterChip key={kind} pressed={selected.includes(kind)} onClick={() => toggle(kind)}>
              <FontAwesomeIcon icon={CRM_ACTIVITY_ICON[kind]} className="h-3 w-3" aria-hidden="true" />
              {labels[kind]}
            </FilterChip>
          ))}
        </div>
      )}
      <Timeline
        items={items}
        locale={locale}
        timeZone={timeZone}
        surface={surface}
        emptyMessage={emptyMessage}
        hasMore={hasMore}
        loadingMore={loadingMore}
        onLoadMore={onLoadMore}
        loadMoreLabel={m.loadMore}
      />
    </section>
  );
}

function FilterChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-7 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
        pressed
          ? 'border-primary bg-primary-subtle text-primary-hover'
          : 'border-border bg-surface-base text-text-secondary hover:bg-surface-overlay hover:text-text-primary',
      )}
    >
      {children}
    </button>
  );
}
