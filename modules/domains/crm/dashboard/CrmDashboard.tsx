'use client';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowTrendDown, faArrowTrendUp, faCircleCheck, faMinus, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { BarList } from '@/modules/ui/BarList';
import { Progress } from '@/modules/ui/Progress';
import { StatCard } from '@/modules/ui/StatCard';
import { fillCrmText, formatCrmAmount } from '../format';
import type { CrmFigureRow, CrmKpi } from '../types';

export type CrmDashboardCard = {
  id: string;
  title: string;
  description?: string;
  rows: CrmFigureRow[];
  /** Values are amounts in this currency (major units). */
  currency?: string;
  /** `value` (largest first, the default) or `none` (as given: a funnel, stages in order). */
  sort?: 'value' | 'none';
  /** Each row's share of the total after the value. */
  showPercent?: boolean;
  /** Under the list: the period, the source of the figures. */
  footnote?: string;
};

export type CrmDashboardSla = {
  title?: string;
  /** Answered within the SLA. */
  met: number;
  total: number;
  /** At or above: good (default 90). */
  goodAt?: number;
  /** At or above: warning; below: serious (default 75). */
  warnAt?: number;
};

export type CrmDashboardMessages = {
  title: string;
  kpis: string;
  slaTitle: string;
  /** `{percent}`, `{met}`, `{total}` */
  slaLine: string;
  slaGood: string;
  slaWarn: string;
  slaBad: string;
  noData: string;
};

export const DEFAULT_CRM_DASHBOARD_MESSAGES: CrmDashboardMessages = {
  title: 'Sales overview',
  kpis: 'Key figures',
  slaTitle: 'Lead response time',
  slaLine: '{percent} % answered in time ({met} of {total})',
  slaGood: 'On target',
  slaWarn: 'Below target',
  slaBad: 'Far below target',
  noData: 'No data for this period.',
};

export type CrmDashboardProps = {
  /** The headline numbers (open pipeline, won this month, win rate, new leads …). */
  kpis?: CrmKpi[];
  /** Ranked breakdowns: pipeline by stage, the lead funnel, revenue by first-touch source, cases by category. */
  cards?: CrmDashboardCard[];
  sla?: CrmDashboardSla;
  /** Filters (period, owner, pipeline) in one row above the figures. */
  filters?: React.ReactNode;
  hideTitle?: boolean;
  locale?: string;
  messages?: Partial<CrmDashboardMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children'>;

/**
 * CrmDashboard — the CRM's report cards: a KPI row on StatCard (value, label and a signed delta coloured by whether the
 * direction is good, with an arrow so colour is never the only cue), ranked BarList cards (one series, one colour,
 * the value printed on every row so the list is its own table view), and the lead-response SLA as a meter with a
 * status icon and words. Figures only: no personal data.
 */
export function CrmDashboard({
  kpis,
  cards,
  sla,
  filters,
  hideTitle = false,
  locale = 'en-US',
  messages,
  className,
  ...rest
}: CrmDashboardProps) {
  const m = { ...DEFAULT_CRM_DASHBOARD_MESSAGES, ...messages };
  const number = new Intl.NumberFormat(locale);

  return (
    <section aria-label={m.title} className={cn('crm-dashboard space-y-4', className)} {...rest}>
      {!hideTitle && <h2 className="text-lg font-semibold text-text-primary">{m.title}</h2>}
      {filters && <div className="flex flex-wrap items-end gap-3" data-part="filters">{filters}</div>}

      {kpis && kpis.length > 0 && (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label={m.kpis} data-part="kpis">
          {kpis.map((k) => (
            <li key={k.id} className="relative">
              <StatCard label={k.label} value={k.value} className={cn('h-full', k.delta && 'pb-10')} />
              {k.delta && <KpiDelta delta={k.delta} />}
            </li>
          ))}
        </ul>
      )}

      {((cards && cards.length > 0) || sla) && (
        <div className="grid gap-4 lg:grid-cols-2" data-part="cards">
          {cards?.map((card) => (
            <article key={card.id} className="rounded-xl border border-border bg-surface-raised p-5 space-y-3" data-card={card.id}>
              <header>
                <h3 className="text-sm font-semibold text-text-primary">{card.title}</h3>
                {card.description && <p className="text-xs text-text-secondary">{card.description}</p>}
              </header>
              <BarList
                ariaLabel={card.title}
                items={card.rows.map((r) => ({ id: r.id, label: r.label, value: r.value, meta: r.meta, href: r.href }))}
                sort={card.sort ?? 'value'}
                showPercent={card.showPercent}
                valueFormatter={(v) => (card.currency ? formatCrmAmount(v, card.currency, locale, true) : number.format(v))}
                emptyMessage={m.noData}
              />
              {card.footnote && <p className="text-xs text-text-secondary">{card.footnote}</p>}
            </article>
          ))}
          {sla && <SlaCard sla={sla} m={m} />}
        </div>
      )}
    </section>
  );
}

function KpiDelta({ delta }: { delta: NonNullable<CrmKpi['delta']> }) {
  const icon = delta.direction === 'up' ? faArrowTrendUp : delta.direction === 'down' ? faArrowTrendDown : faMinus;
  const tone =
    delta.direction === 'flat' || delta.good === undefined
      ? 'text-text-secondary'
      : delta.good
        ? 'text-success-fg bg-success-subtle'
        : 'text-error-fg bg-error-subtle';
  return (
    <p className="absolute bottom-3 inset-s-5 inset-e-5 flex flex-wrap items-center gap-1.5 text-xs" data-part="delta" data-direction={delta.direction}>
      <span className={cn('inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-medium', tone)}>
        <FontAwesomeIcon icon={icon} className="h-3 w-3" aria-hidden="true" />
        {delta.value}
      </span>
      {delta.period && <span className="text-text-secondary">{delta.period}</span>}
    </p>
  );
}

function SlaCard({ sla, m }: { sla: CrmDashboardSla; m: CrmDashboardMessages }) {
  const percent = sla.total > 0 ? Math.round((sla.met / sla.total) * 100) : 0;
  const goodAt = sla.goodAt ?? 90;
  const warnAt = sla.warnAt ?? 75;
  const state = percent >= goodAt ? 'good' : percent >= warnAt ? 'warn' : 'bad';
  const line = fillCrmText(m.slaLine, { percent, met: sla.met, total: sla.total });
  return (
    <article className="rounded-xl border border-border bg-surface-raised p-5 space-y-3" data-card="sla" data-state={state}>
      <h3 className="text-sm font-semibold text-text-primary">{sla.title ?? m.slaTitle}</h3>
      {sla.total === 0 ? (
        <p className="text-sm text-text-secondary">{m.noData}</p>
      ) : (
        <>
          <Progress value={percent} variant={state === 'good' ? 'success' : state === 'warn' ? 'warning' : 'error'} label={line} />
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                state === 'good' ? 'bg-success-subtle text-success-fg' : state === 'warn' ? 'bg-warning-subtle text-warning-fg' : 'bg-error-subtle text-error-fg',
              )}
            >
              <FontAwesomeIcon icon={state === 'good' ? faCircleCheck : faTriangleExclamation} className="h-3 w-3" aria-hidden="true" />
              {state === 'good' ? m.slaGood : state === 'warn' ? m.slaWarn : m.slaBad}
            </span>
            <span className="text-text-primary">{line}</span>
          </p>
        </>
      )}
    </article>
  );
}
