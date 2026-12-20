'use client';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBuilding, faCalendarDay, faHandshake, faHourglassHalf } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Avatar } from '@/modules/ui/Avatar';
import { Badge } from '@/modules/ui/Badge';
import { fillCrmText, formatCrmDate, formatCrmMoney } from '../format';
import { isRotting } from './pipeline';
import type { CrmDeal, CrmStage } from '../types';

export type DealCardMessages = {
  /** `{days}` */
  idle: string;
  /** `{date}` */
  closes: string;
  /** `{partner}` */
  partner: string;
  next: string;
  unassigned: string;
  /** `{probability}` */
  probability: string;
};

export const DEFAULT_DEAL_CARD_MESSAGES: DealCardMessages = {
  idle: 'Idle {days} days',
  closes: 'Closes {date}',
  partner: 'Via {partner}',
  next: 'Next:',
  unassigned: 'Unassigned',
  probability: '{probability} %',
};

export type DealCardProps = {
  deal: CrmDeal;
  /** The deal's stage: for the rotting mark and the probability. */
  stage?: CrmStage;
  /** Makes the title a button (outside a board; on a board the card itself opens). */
  onOpen?: (deal: CrmDeal) => void;
  /** Shows the stage probability beside the value. */
  showProbability?: boolean;
  locale?: string;
  messages?: Partial<DealCardMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children'>;

/**
 * DealCard — one deal: title, company and contact, value, expected close, owner, the partner of a registered deal, the
 * next step, tags, and a rotting mark when it has been idle longer than its stage allows. Used on the PipelineBoard
 * and in related lists.
 */
export function DealCard({
  deal,
  stage,
  onOpen,
  showProbability = false,
  locale = 'en-US',
  messages,
  className,
  ...rest
}: DealCardProps) {
  const m = { ...DEFAULT_DEAL_CARD_MESSAGES, ...messages };
  const rotting = isRotting(deal, stage);

  return (
    <article
      className={cn('crm-deal-card space-y-2 text-start', className)}
      data-rotting={rotting || undefined}
      {...rest}
    >
      <div className="flex items-start justify-between gap-2">
        {onOpen ? (
          <button
            type="button"
            onClick={() => onOpen(deal)}
            className="min-w-0 text-start text-sm font-semibold text-text-primary hover:text-primary rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            {deal.title}
          </button>
        ) : (
          <h4 className="min-w-0 text-sm font-semibold text-text-primary">{deal.title}</h4>
        )}
        {deal.owner ? (
          <span title={deal.owner.name} className="shrink-0">
            <Avatar name={deal.owner.name} src={deal.owner.avatar} size="xs" />
            <span className="sr-only">{deal.owner.name}</span>
          </span>
        ) : (
          <span className="shrink-0 text-[11px] text-text-secondary">{m.unassigned}</span>
        )}
      </div>

      {(deal.company || deal.person) && (
        <p className="flex min-w-0 items-center gap-1.5 text-xs text-text-secondary">
          <FontAwesomeIcon icon={faBuilding} className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{[deal.company, deal.person].filter(Boolean).join(' · ')}</span>
        </p>
      )}

      <p className="flex items-baseline gap-2">
        <span className="text-base font-semibold text-text-primary" data-part="value">{formatCrmMoney(deal.value, locale)}</span>
        {showProbability && stage && (
          <span className="text-xs text-text-secondary">{fillCrmText(m.probability, { probability: stage.probability })}</span>
        )}
      </p>

      {deal.nextStep && (
        <p className="text-xs text-text-secondary">
          <span className="font-medium text-text-primary">{m.next}</span> {deal.nextStep}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        {deal.expectedClose && (
          <span className="inline-flex items-center gap-1 text-xs text-text-secondary">
            <FontAwesomeIcon icon={faCalendarDay} className="h-3 w-3" aria-hidden="true" />
            {fillCrmText(m.closes, { date: formatCrmDate(deal.expectedClose, locale) })}
          </span>
        )}
        {rotting && (
          <Badge variant="warning" size="sm" className="gap-1" data-part="rotting">
            <FontAwesomeIcon icon={faHourglassHalf} className="h-2.5 w-2.5" aria-hidden="true" />
            {fillCrmText(m.idle, { days: deal.idleDays ?? 0 })}
          </Badge>
        )}
        {deal.partner && (
          <Badge variant="primary" size="sm" className="gap-1">
            <FontAwesomeIcon icon={faHandshake} className="h-2.5 w-2.5" aria-hidden="true" />
            {fillCrmText(m.partner, { partner: deal.partner })}
          </Badge>
        )}
        {deal.tags?.map((t) => (
          <Badge key={t.id} variant={t.tone ?? 'neutral'} size="sm">{t.label}</Badge>
        ))}
      </div>
    </article>
  );
}
