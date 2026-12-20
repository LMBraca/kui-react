'use client';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBuilding, faCodeMerge, faEyeSlash, faUser, faUserTie } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Avatar } from '@/modules/ui/Avatar';
import { Badge } from '@/modules/ui/Badge';
import { fillCrmText, formatCrmDate } from '../format';
import type { CrmCompanyType, CrmRecord, CrmTone } from '../types';

export type RecordHeaderMessages = {
  person: string;
  company: string;
  owner: string;
  noOwner: string;
  tags: string;
  facts: string;
  customer: string;
  prospect: string;
  supplier: string;
  partner: string;
  other: string;
  /** `{partner}` */
  addedBy: string;
  /** Staff only: `{partner}`. */
  removedBy: string;
  /** `{date}` */
  removedOn: string;
  /** `{name}` */
  mergedInto: string;
};

export const DEFAULT_RECORD_HEADER_MESSAGES: RecordHeaderMessages = {
  person: 'Person',
  company: 'Company',
  owner: 'Owner',
  noOwner: 'No owner',
  tags: 'Tags',
  facts: 'Key facts',
  customer: 'Customer',
  prospect: 'Prospect',
  supplier: 'Supplier',
  partner: 'Partner',
  other: 'Other',
  addedBy: 'Added by {partner}',
  removedBy: 'Removed by {partner}',
  removedOn: 'on {date}',
  mergedInto: 'Merged into {name}',
};

const TAG_VARIANT: Record<CrmTone, 'neutral' | 'primary' | 'success' | 'warning' | 'error' | 'info'> = {
  neutral: 'neutral', primary: 'primary', success: 'success', warning: 'warning', error: 'error', info: 'info',
};

const TYPE_VARIANT: Record<CrmCompanyType, 'success' | 'info' | 'neutral' | 'primary'> = {
  customer: 'success', prospect: 'info', supplier: 'neutral', partner: 'primary', other: 'neutral',
};

export type RecordHeaderProps = {
  record: CrmRecord;
  /** Header buttons (Edit, Merge, New deal): never a tab row. */
  actions?: React.ReactNode;
  /**
   * The "removed by <partner>" badge slot. Default: a warning badge built from `record.removedByPartner`. Pass `null`
   * to hide it (a partner's own view never shows it: the record is gone for them).
   */
  removedBadge?: React.ReactNode;
  /** Makes the owner a button (change owner). */
  onOwnerClick?: () => void;
  /** Heading level of the name. Default 1 (the record screen's title). */
  headingLevel?: 1 | 2 | 3;
  locale?: string;
  messages?: Partial<RecordHeaderMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children'>;

/**
 * RecordHeader — the top of a person or company record: photo or logo, name and subtitle, company types, the owner,
 * tags and key facts, the header actions, and for staff the "removed by <partner>" mark (RD-14) or the merged-into
 * link.
 */
export function RecordHeader({
  record,
  actions,
  removedBadge,
  onOwnerClick,
  headingLevel = 1,
  locale = 'en-US',
  messages,
  className,
  ...rest
}: RecordHeaderProps) {
  const m = { ...DEFAULT_RECORD_HEADER_MESSAGES, ...messages };
  const Heading = `h${headingLevel}` as 'h1' | 'h2' | 'h3';
  const removal = record.removedByPartner;

  const defaultRemoved = removal ? (
    <Badge variant="warning" size="md" className="inline-flex items-center gap-1.5" data-part="removed-badge">
      <FontAwesomeIcon icon={faEyeSlash} className="h-3 w-3" aria-hidden="true" />
      {fillCrmText(m.removedBy, { partner: removal.partnerName })}
      {removal.removedAt && <span className="font-normal">{fillCrmText(m.removedOn, { date: formatCrmDate(removal.removedAt, locale) })}</span>}
    </Badge>
  ) : null;
  const removedNode = removedBadge === undefined ? defaultRemoved : removedBadge;

  const ownerInner = record.owner ? (
    <>
      <Avatar name={record.owner.name} src={record.owner.avatar} size="xs" />
      <span className="truncate">{record.owner.name}</span>
    </>
  ) : (
    <span className="text-text-secondary">{m.noOwner}</span>
  );

  return (
    <header
      className={cn('crm-record-header rounded-xl border border-border bg-surface-raised p-5 space-y-4', className)}
      data-kind={record.kind}
      {...rest}
    >
      <div className="flex flex-wrap items-start gap-4">
        <div className="relative shrink-0" data-part="avatar">
          {record.avatar ? (
            <Avatar name={record.name} src={record.avatar} size="xl" className={record.kind === 'company' ? 'rounded-xl' : undefined} />
          ) : (
            <span
              aria-hidden="true"
              className={cn(
                'flex h-16 w-16 items-center justify-center bg-primary-subtle text-primary-hover',
                record.kind === 'company' ? 'rounded-xl' : 'rounded-full',
              )}
            >
              <FontAwesomeIcon icon={record.kind === 'company' ? faBuilding : faUser} className="h-6 w-6" />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-text-secondary">
            {record.kind === 'company' ? m.company : m.person}
          </p>
          <Heading className="text-xl font-semibold text-text-primary break-words" data-part="name">{record.name}</Heading>
          {record.subtitle && <p className="text-sm text-text-secondary">{record.subtitle}</p>}
          {(record.types?.length || record.addedByPartner || removedNode || record.mergedInto) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1" data-part="badges">
              {record.types?.map((t) => (
                <Badge key={t} variant={TYPE_VARIANT[t]} size="md">{m[t]}</Badge>
              ))}
              {record.addedByPartner && (
                <Badge variant="neutral" size="md">{fillCrmText(m.addedBy, { partner: record.addedByPartner })}</Badge>
              )}
              {removedNode}
              {record.mergedInto && (
                <Badge variant="info" size="md" className="inline-flex items-center gap-1.5">
                  <FontAwesomeIcon icon={faCodeMerge} className="h-3 w-3" aria-hidden="true" />
                  {record.mergedInto.href ? (
                    <a
                      href={record.mergedInto.href}
                      className="underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                    >
                      {fillCrmText(m.mergedInto, { name: record.mergedInto.label })}
                    </a>
                  ) : (
                    fillCrmText(m.mergedInto, { name: record.mergedInto.label })
                  )}
                </Badge>
              )}
            </div>
          )}
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2 ms-auto" data-part="actions">{actions}</div>}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-4 text-sm">
        <div className="flex min-w-0 items-center gap-2" data-part="owner">
          <FontAwesomeIcon icon={faUserTie} className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
          <span className="text-text-secondary">{m.owner}:</span>
          {onOwnerClick ? (
            <button
              type="button"
              onClick={onOwnerClick}
              className="inline-flex min-w-0 items-center gap-1.5 rounded px-1 font-medium text-text-primary hover:bg-surface-overlay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {ownerInner}
            </button>
          ) : (
            <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-text-primary">{ownerInner}</span>
          )}
        </div>
        {record.tags && record.tags.length > 0 && (
          <ul className="flex flex-wrap items-center gap-1.5" aria-label={m.tags} data-part="tags">
            {record.tags.map((tag) => (
              <li key={tag.id}>
                <Badge variant={TAG_VARIANT[tag.tone ?? 'neutral']} size="md">{tag.label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      {record.facts && record.facts.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4" data-part="facts">
          {record.facts.map((fact) => (
            <div key={fact.id} className="min-w-0">
              <dt className="text-xs text-text-secondary">{fact.label}</dt>
              <dd className="truncate text-sm font-medium text-text-primary">
                {fact.href ? (
                  <a
                    href={fact.href}
                    className="text-primary-hover hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                  >
                    {fact.value}
                  </a>
                ) : (
                  fact.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}
