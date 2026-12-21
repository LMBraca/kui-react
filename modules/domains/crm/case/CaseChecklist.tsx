'use client';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck, faCircleExclamation, faCircleMinus } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { Progress } from '@/modules/ui/Progress';
import { fillCrmText } from '../format';
import type { CrmCaseItem, CrmCaseItemState } from '../types';

export type CaseChecklistMessages = {
  title: string;
  items: string;
  done: string;
  missing: string;
  optional: string;
  complete: string;
  open: string;
  /** `{items}`: the labels of the items that count and are not done. */
  missingList: string;
  /** Between the labels in `missingList`. */
  listSeparator: string;
  /** The bar's accessible name and the line beside it: `{done}`, `{total}`, `{percent}`. */
  progress: string;
  /** The accessible name of a row's action: `{action}`, `{item}`. */
  itemAction: string;
  empty: string;
};

export const DEFAULT_CASE_CHECKLIST_MESSAGES: CaseChecklistMessages = {
  title: 'Case checklist',
  items: 'Case items',
  done: 'Done',
  missing: 'Missing',
  optional: 'Optional',
  complete: 'Case complete',
  open: 'Case open',
  missingList: 'Missing: {items}',
  listSeparator: ', ',
  progress: '{done} of {total} items done',
  itemAction: '{action} {item}',
  empty: 'Nothing to check yet.',
};

export type CaseChecklistSummary = {
  /** `complete` when every item that counts is done (also when no item counts), else `open`. */
  state: 'complete' | 'open';
  /** Items that count. */
  total: number;
  /** Items that count and are done. */
  done: number;
  /** done ÷ total in whole percent, rounded down so 100 means complete; 100 when no item counts. */
  percent: number;
  /** The items that count and are not done, in the given order. */
  missing: CrmCaseItem[];
};

/** Whether an item counts towards a complete case: `counts` when given, else every state but `optional`. */
export function caseItemCounts(item: CrmCaseItem): boolean {
  return item.counts ?? item.state !== 'optional';
}

/** The checklist's figures and overall state from the host's items. Pure: the WordPress port mirrors it. */
export function caseChecklistState(items: CrmCaseItem[]): CaseChecklistSummary {
  const counting = items.filter(caseItemCounts);
  const done = counting.filter((i) => i.state === 'done').length;
  const total = counting.length;
  return {
    state: done === total ? 'complete' : 'open',
    total,
    done,
    // Integer arithmetic: (57 / 100) * 100 is 56.99… in floating point, 5700 / 100 is exactly 57.
    percent: total === 0 ? 100 : Math.floor((done * 100) / total),
    missing: counting.filter((i) => i.state !== 'done'),
  };
}

const STATE_ICON = { done: faCircleCheck, missing: faCircleExclamation, optional: faCircleMinus } as const;
const STATE_ICON_TONE: Record<CrmCaseItemState, string> = {
  done: 'text-success-fg',
  missing: 'text-warning-fg',
  optional: 'text-text-secondary',
};
const STATE_VARIANT: Record<CrmCaseItemState, 'success' | 'warning' | 'neutral'> = {
  done: 'success',
  missing: 'warning',
  optional: 'neutral',
};

export type CaseChecklistProps = {
  /** The case's items, in the order to show them. */
  items: CrmCaseItem[];
  /** Called by a row's action button (an action without `href`). */
  onItemAction?: (item: CrmCaseItem) => void;
  /** Heading level of the title. Default 3 (a card beside a form or on a case screen). */
  headingLevel?: 2 | 3 | 4;
  hideTitle?: boolean;
  messages?: Partial<CaseChecklistMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children'>;

/**
 * CaseChecklist — what a case holds and what it still misses: one row per item the host gives (done, missing or
 * optional, with a count in words, a hint and an optional Add / Replace action), a completeness bar over the items
 * that count, and the overall state in words ("Case complete", or "Case open" with "Missing: invoice, device
 * photos"). Icons and words carry the state, never colour alone. The summary is a polite live region, so a checklist
 * beside a form announces the change when an item is added.
 */
export function CaseChecklist({
  items,
  onItemAction,
  headingLevel = 3,
  hideTitle = false,
  messages,
  className,
  ...rest
}: CaseChecklistProps) {
  const m = { ...DEFAULT_CASE_CHECKLIST_MESSAGES, ...messages };
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4';
  const summary = caseChecklistState(items);
  const complete = summary.state === 'complete';
  const progressText = fillCrmText(m.progress, { done: summary.done, total: summary.total, percent: summary.percent });

  return (
    <section
      aria-label={m.title}
      className={cn('crm-case-checklist rounded-xl border border-border bg-surface-raised p-5 space-y-4', className)}
      data-state={items.length === 0 ? 'empty' : summary.state}
      {...rest}
    >
      {!hideTitle && <Heading className="text-sm font-semibold text-text-primary">{m.title}</Heading>}

      {/* The live region stays mounted (an empty one when there are no items), so the first item added is announced. */}
      <div role="status" className="space-y-1 empty:hidden" data-part="summary">
        {items.length > 0 && (
          <>
            <Badge variant={complete ? 'success' : 'info'} size="md" className="inline-flex items-center gap-1.5">
              <FontAwesomeIcon icon={complete ? faCircleCheck : faCircleExclamation} className="h-3 w-3" aria-hidden="true" />
              {complete ? m.complete : m.open}
            </Badge>
            {!complete && (
              <p className="text-sm text-text-primary" data-part="missing">
                {fillCrmText(m.missingList, { items: summary.missing.map((i) => i.label).join(m.listSeparator) })}
              </p>
            )}
          </>
        )}
      </div>

      {summary.total > 0 && (
        <div className="space-y-1" data-part="progress">
          <Progress value={summary.percent} variant={complete ? 'success' : 'primary'} size="sm" label={progressText} />
          <p className="text-xs tabular-nums text-text-secondary">{progressText}</p>
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-text-secondary" data-part="empty">{m.empty}</p>
      ) : (
        <ul className="divide-y divide-border" aria-label={m.items} data-part="items">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-start gap-3 py-2.5 first:pt-0 last:pb-0"
              data-part="item"
              data-item={item.id}
              data-item-state={item.state}
              data-counts={caseItemCounts(item) ? 'true' : 'false'}
            >
              <FontAwesomeIcon
                icon={STATE_ICON[item.state]}
                className={cn('mt-0.5 h-4 w-4 shrink-0', STATE_ICON_TONE[item.state])}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="font-medium text-text-primary">{item.label}</span>
                  {item.countLabel && <span className="text-xs tabular-nums text-text-secondary" data-part="count">{item.countLabel}</span>}
                </p>
                {item.hint && <p className="text-xs text-text-secondary" data-part="hint">{item.hint}</p>}
              </div>
              <div className="flex items-center gap-2 ms-auto">
                <Badge variant={STATE_VARIANT[item.state]} size="sm" data-part="item-state">{m[item.state]}</Badge>
                {item.action?.href ? (
                  <Button
                    as="a"
                    href={item.action.href}
                    size="xs"
                    variant="outline"
                    aria-label={fillCrmText(m.itemAction, { action: item.action.label, item: item.label })}
                    data-part="item-action"
                  >
                    {item.action.label}
                  </Button>
                ) : item.action && onItemAction ? (
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => onItemAction(item)}
                    aria-label={fillCrmText(m.itemAction, { action: item.action.label, item: item.label })}
                    data-part="item-action"
                  >
                    {item.action.label}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
