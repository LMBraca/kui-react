'use client';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBuilding, faClock, faFire, faInbox } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Avatar } from '@/modules/ui/Avatar';
import { Badge } from '@/modules/ui/Badge';
import { fillCrmText, formatCrmDateTime, formatCrmMoney, hoursUntil } from '../format';
import type { CrmLead, CrmLeadStatus } from '../types';

export type LeadCardMessages = {
  new: string;
  contacted: string;
  qualified: string;
  converted: string;
  disqualified: string;
  spam: string;
  hot: string;
  /** `{score}` */
  score: string;
  unassigned: string;
  /** `{hours}` */
  respondIn: string;
  /** `{hours}` */
  slaMissed: string;
  /** `{date}` */
  respondedAt: string;
  /** `{campaign}` */
  campaign: string;
  received: string;
};

export const DEFAULT_LEAD_CARD_MESSAGES: LeadCardMessages = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  converted: 'Converted',
  disqualified: 'Disqualified',
  spam: 'Spam',
  hot: 'Hot',
  score: 'Score {score}',
  unassigned: 'Unassigned',
  respondIn: 'Respond within {hours} h',
  slaMissed: 'Response overdue by {hours} h',
  respondedAt: 'Answered {date}',
  campaign: 'Campaign: {campaign}',
  received: 'Received',
};

export const CRM_LEAD_STATUS_VARIANT: Record<CrmLeadStatus, 'info' | 'primary' | 'success' | 'neutral' | 'error'> = {
  new: 'info',
  contacted: 'primary',
  qualified: 'success',
  converted: 'success',
  disqualified: 'neutral',
  spam: 'error',
};

export type CrmLeadSla = { state: 'met' | 'due' | 'missed' | 'none'; hours: number | null };

/** The first-response SLA of a lead against `now`: met (answered), due (hours left), missed (hours past) or none. */
export function leadSla(lead: CrmLead, now: string | Date | number): CrmLeadSla {
  if (lead.firstResponseAt) return { state: 'met', hours: null };
  if (!lead.slaDueAt || lead.status === 'disqualified' || lead.status === 'spam' || lead.status === 'converted') {
    return { state: 'none', hours: null };
  }
  const h = hoursUntil(lead.slaDueAt, now);
  if (h === null) return { state: 'none', hours: null };
  return h < 0 ? { state: 'missed', hours: -h } : { state: 'due', hours: h };
}

export type LeadCardProps = {
  lead: CrmLead;
  /** The server's "now", for the SLA line. Without it the SLA is not shown. */
  now?: string | Date | number;
  /** Quick actions (Log call, Convert, Disqualify) as header buttons. */
  actions?: React.ReactNode;
  onOpen?: (lead: CrmLead) => void;
  locale?: string;
  timeZone?: string;
  messages?: Partial<LeadCardMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children'>;

/**
 * LeadCard — one inbound request: who and which company, where it came from (source, campaign), status, score and
 * the hot mark, the owner, the value estimate and products asked about, and the first-response SLA (time left, or
 * overdue) against the server's `now`.
 */
export function LeadCard({
  lead,
  now,
  actions,
  onOpen,
  locale = 'en-US',
  timeZone,
  messages,
  className,
  ...rest
}: LeadCardProps) {
  const m = { ...DEFAULT_LEAD_CARD_MESSAGES, ...messages };
  const sla = now === undefined ? null : leadSla(lead, now);

  return (
    <article
      className={cn('crm-lead-card rounded-lg border border-border bg-surface-base p-3 space-y-2', lead.hot && 'border-s-4 border-s-warning', className)}
      data-status={lead.status}
      data-hot={lead.hot || undefined}
      {...rest}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {onOpen ? (
            <button
              type="button"
              onClick={() => onOpen(lead)}
              className="text-start text-sm font-semibold text-text-primary hover:text-primary rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {lead.name}
            </button>
          ) : (
            <h4 className="text-sm font-semibold text-text-primary">{lead.name}</h4>
          )}
          {lead.company && (
            <p className="flex items-center gap-1.5 text-xs text-text-secondary">
              <FontAwesomeIcon icon={faBuilding} className="h-3 w-3" aria-hidden="true" />
              <span className="truncate">{lead.company}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          {lead.hot && (
            <Badge variant="warning" size="sm" className="gap-1" data-part="hot">
              <FontAwesomeIcon icon={faFire} className="h-2.5 w-2.5" aria-hidden="true" />
              {m.hot}
            </Badge>
          )}
          <Badge variant={CRM_LEAD_STATUS_VARIANT[lead.status]} size="sm">{m[lead.status]}</Badge>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
        <span className="inline-flex items-center gap-1">
          <FontAwesomeIcon icon={faInbox} className="h-3 w-3" aria-hidden="true" />
          {lead.source}
        </span>
        {lead.campaign && <span>{fillCrmText(m.campaign, { campaign: lead.campaign })}</span>}
        {lead.score !== undefined && <span>{fillCrmText(m.score, { score: lead.score })}</span>}
        {lead.country && <span>{lead.country}</span>}
      </div>

      {(lead.value || (lead.products && lead.products.length > 0)) && (
        <p className="text-xs text-text-secondary">
          {lead.value && <span className="me-2 text-sm font-semibold text-text-primary">{formatCrmMoney(lead.value, locale)}</span>}
          {lead.products?.join(', ')}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
        <span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
          {lead.owner ? (
            <>
              <Avatar name={lead.owner.name} src={lead.owner.avatar} size="xs" />
              {lead.owner.name}
            </>
          ) : (
            m.unassigned
          )}
        </span>
        {sla && sla.state === 'missed' ? (
          <Badge variant="error" size="md" className="gap-1" data-part="sla" data-sla="missed">
            <FontAwesomeIcon icon={faClock} className="h-3 w-3" aria-hidden="true" />
            {fillCrmText(m.slaMissed, { hours: sla.hours ?? 0 })}
          </Badge>
        ) : sla && sla.state !== 'none' ? (
          <span
            className={cn('inline-flex items-center gap-1 text-xs', sla.state === 'due' ? 'font-medium text-text-primary' : 'text-text-secondary')}
            data-part="sla"
            data-sla={sla.state}
          >
            <FontAwesomeIcon icon={faClock} className="h-3 w-3" aria-hidden="true" />
            {sla.state === 'due'
              ? fillCrmText(m.respondIn, { hours: sla.hours ?? 0 })
              : fillCrmText(m.respondedAt, { date: formatCrmDateTime(lead.firstResponseAt, locale, timeZone) })}
          </span>
        ) : (
          <span className="text-xs text-text-secondary">
            {m.received} <time dateTime={lead.createdAt}>{formatCrmDateTime(lead.createdAt, locale, timeZone)}</time>
          </span>
        )}
      </div>

      {actions && <div className="flex flex-wrap gap-2" data-part="actions">{actions}</div>}
    </article>
  );
}
