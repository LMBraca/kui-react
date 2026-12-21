'use client';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faFlag } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Progress } from '@/modules/ui/Progress';
import { StatCard } from '@/modules/ui/StatCard';
import { fillCrmText } from '../format';
import type { CrmCaseRateFigures } from '../types';

export type CaseRateCardMessages = {
  title: string;
  /** The title when `partner` is given: `{partner}`. */
  titleFor: string;
  figures: string;
  bought: string;
  used: string;
  withCase: string;
  complete: string;
  /** The complete figure when `figures.cases` is given: `{complete}`, `{cases}`. */
  completeOf: string;
  rate: string;
  /** `{rate}` */
  ratePercent: string;
  /** Shown instead of a rate when no code is used. */
  noRate: string;
  /** The bar's accessible name and the line under it: `{rate}`, `{withCase}`, `{used}`, `{without}`. */
  rateLine: string;
  noneUsed: string;
  flagsNone: string;
  flagsOne: string;
  /** `{count}` */
  flagsMany: string;
  /** The link to the partner's case list. */
  showCases: string;
};

export const DEFAULT_CASE_RATE_CARD_MESSAGES: CaseRateCardMessages = {
  title: 'Code cases',
  titleFor: 'Code cases: {partner}',
  figures: 'Code figures',
  bought: 'Codes bought',
  used: 'Codes used',
  withCase: 'Used with a case',
  complete: 'Cases complete',
  completeOf: '{complete} of {cases}',
  rate: 'Case rate',
  ratePercent: '{rate} %',
  noRate: '—',
  rateLine: '{withCase} of {used} used codes have a case ({without} without)',
  noneUsed: 'No code used yet.',
  flagsNone: 'No open flags',
  flagsOne: '1 open flag',
  flagsMany: '{count} open flags',
  showCases: 'Show the cases',
};

/**
 * The case rate: used codes with a case ÷ used codes, in whole percent rounded down (100 only when every used code has
 * a case), or null when no code is used. `withCase` above `used` is read as `used`. Pure: the WordPress port mirrors it.
 */
export function caseRate(used: number, withCase: number): number | null {
  if (!(used > 0)) return null;
  const covered = Math.min(Math.max(withCase, 0), used);
  // Integer arithmetic, so an exact share is never floored one below (0.57 * 100 is 56.99… in floating point).
  return Math.floor((covered * 100) / used);
}

export type CaseRateCardProps = {
  figures: CrmCaseRateFigures;
  /** The partner's name, in the title (leave it out on the partner's own company card, where the title says enough). */
  partner?: string;
  /** The period the figures cover ("Last 12 months", "December 2026"). */
  period?: string;
  /** Makes the open-flags line a link (the review list filtered to this partner). */
  flagsHref?: string;
  /** A link to the partner's code cases. */
  casesHref?: string;
  /** Heading level of the title. Default 3 (a card on a company record or a report page). */
  headingLevel?: 2 | 3 | 4;
  locale?: string;
  messages?: Partial<CaseRateCardMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children'>;

/**
 * CaseRateCard — one partner's codes and cases: codes bought, used, used with a case and cases complete on StatCard
 * tiles, the case rate as a figure with a meter (one value, one colour, the numbers in words beside it, "—" when no
 * code is used), the open flags with a link, and the period. Figures only, staff screens: no ranking, no judgement
 * (a flag or a low rate changes nothing by itself).
 */
export function CaseRateCard({
  figures,
  partner,
  period,
  flagsHref,
  casesHref,
  headingLevel = 3,
  locale = 'en-US',
  messages,
  className,
  ...rest
}: CaseRateCardProps) {
  const m = { ...DEFAULT_CASE_RATE_CARD_MESSAGES, ...messages };
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4';
  const number = new Intl.NumberFormat(locale);
  const n = (v: number) => number.format(v);
  const title = partner ? fillCrmText(m.titleFor, { partner }) : m.title;
  const rate = caseRate(figures.used, figures.withCase);
  const withCase = Math.min(Math.max(figures.withCase, 0), figures.used);
  const rateText = rate === null ? m.noRate : fillCrmText(m.ratePercent, { rate: n(rate) });
  const rateLine = fillCrmText(m.rateLine, {
    rate: rate === null ? m.noRate : n(rate),
    withCase: n(withCase),
    used: n(figures.used),
    without: n(Math.max(figures.used - withCase, 0)),
  });

  const tiles = [
    { id: 'bought', label: m.bought, value: n(figures.bought) },
    { id: 'used', label: m.used, value: n(figures.used) },
    { id: 'with-case', label: m.withCase, value: n(figures.withCase) },
    {
      id: 'complete',
      label: m.complete,
      value: figures.cases === undefined ? n(figures.complete) : fillCrmText(m.completeOf, { complete: n(figures.complete), cases: n(figures.cases) }),
    },
  ];

  const flags = figures.openFlags;
  const flagsText =
    flags === undefined ? '' : flags === 0 ? m.flagsNone : flags === 1 ? m.flagsOne : fillCrmText(m.flagsMany, { count: n(flags) });

  return (
    <section
      aria-label={title}
      className={cn('crm-case-rate-card rounded-xl border border-border bg-surface-raised p-5 space-y-4', className)}
      data-state={rate === null ? 'empty' : 'ready'}
      {...rest}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1" data-part="header">
        <Heading className="text-sm font-semibold text-text-primary">{title}</Heading>
        {period && <p className="text-xs text-text-secondary" data-part="period">{period}</p>}
      </header>

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={m.figures} data-part="figures">
        {tiles.map((t) => (
          <li key={t.id} data-figure={t.id}>
            <StatCard label={t.label} value={t.value} className="h-full bg-surface-base" />
          </li>
        ))}
      </ul>

      <div className="space-y-2" data-part="rate">
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-xs text-text-secondary">{m.rate}</span>
          <span className="text-2xl font-black tabular-nums text-text-primary" data-part="rate-value">{rateText}</span>
        </p>
        {rate === null ? (
          <p className="text-sm text-text-secondary" data-part="rate-line">{m.noneUsed}</p>
        ) : (
          <>
            <Progress value={rate} size="sm" label={rateLine} />
            <p className="text-sm text-text-primary" data-part="rate-line">{rateLine}</p>
          </>
        )}
      </div>

      {(flags !== undefined || casesHref) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
          {flags !== undefined && (
            <p className="inline-flex items-center gap-2" data-part="flags" data-count={flags}>
              <FontAwesomeIcon
                icon={faFlag}
                className={cn('h-3.5 w-3.5', flags > 0 ? 'text-warning-fg' : 'text-text-secondary')}
                aria-hidden="true"
              />
              {flagsHref && flags > 0 ? (
                <a
                  href={flagsHref}
                  className="font-medium text-primary-hover hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                >
                  {flagsText}
                </a>
              ) : (
                <span className={flags > 0 ? 'font-medium text-text-primary' : 'text-text-secondary'}>{flagsText}</span>
              )}
            </p>
          )}
          {casesHref && (
            <a
              href={casesHref}
              className="inline-flex items-center gap-1.5 ms-auto font-medium text-primary-hover hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
              data-part="cases-link"
            >
              {m.showCases}
              <FontAwesomeIcon icon={faArrowRight} className="h-3 w-3 rtl:-scale-x-100" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}
