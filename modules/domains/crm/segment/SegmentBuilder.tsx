'use client';
import { useId, useMemo, useState } from 'react';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faTrash, faUsers } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { AlertBanner } from '@/modules/ui/AlertBanner';
import { Button } from '@/modules/ui/Button';
import { ButtonGroup } from '@/modules/ui/ButtonGroup';
import { Input } from '@/modules/ui/Input';
import { Select } from '@/modules/ui/Select';
import { fillCrmText } from '../format';
import {
  CRM_SEGMENT_OPERATORS,
  DEFAULT_CRM_SEGMENT_OPERATOR_LABELS,
  describeSegment,
  emptySegment,
  newCondition,
  newGroup,
  operatorNeedsValue,
  validateSegment,
  type CrmSegmentErrorCode,
  type CrmSegmentOperatorLabels,
} from './segment';
import type { CrmSegment, CrmSegmentCondition, CrmSegmentField, CrmSegmentJoin, CrmSegmentOperator } from '../types';

export type SegmentBuilderMessages = {
  title: string;
  /** Between groups. */
  groupsJoin: string;
  /** Inside a group. */
  rowsJoin: string;
  and: string;
  or: string;
  /** `{n}` */
  group: string;
  field: string;
  operator: string;
  value: string;
  /** `{n}` */
  removeCondition: string;
  /** `{n}` */
  removeGroup: string;
  addCondition: string;
  addGroup: string;
  choose: string;
  summary: string;
  noConditions: string;
  save: string;
  cancel: string;
  count: string;
  /** `{count}` */
  matches: string;
  unsaved: string;
  /** `{count}` */
  fixErrors: string;
  errField: string;
  errOperator: string;
  errValue: string;
  errNumber: string;
  errDate: string;
};

export const DEFAULT_SEGMENT_BUILDER_MESSAGES: SegmentBuilderMessages = {
  title: 'Conditions',
  groupsJoin: 'Combine groups with',
  rowsJoin: 'Combine conditions with',
  and: 'And',
  or: 'Or',
  group: 'Group {n}',
  field: 'Field',
  operator: 'Condition',
  value: 'Value',
  removeCondition: 'Remove condition {n}',
  removeGroup: 'Remove group {n}',
  addCondition: 'Add condition',
  addGroup: 'Add group',
  choose: 'Choose…',
  summary: 'In words',
  noConditions: 'No conditions yet.',
  save: 'Save segment',
  cancel: 'Discard changes',
  count: 'Count people',
  matches: '{count} people match',
  unsaved: 'Unsaved changes',
  fixErrors: 'Check {count} condition(s) below.',
  errField: 'Choose a field.',
  errOperator: 'Choose a condition this field takes.',
  errValue: 'Enter a value.',
  errNumber: 'Enter a number.',
  errDate: 'Enter a date (YYYY-MM-DD).',
};

const ERROR_KEY: Record<CrmSegmentErrorCode, keyof SegmentBuilderMessages> = {
  field: 'errField', operator: 'errOperator', value: 'errValue', number: 'errNumber', date: 'errDate',
};

export type SegmentBuilderProps = {
  /** The fields a condition can test (any field, tag, country, owner, lead status, orders, lifetime value, consent …). */
  fields: CrmSegmentField[];
  /** The saved segment. The builder edits a draft of it; nothing reaches the host before Save. */
  value?: CrmSegment;
  /** Saves the draft (only a valid one); a rejected promise keeps the draft and shows the error. */
  onSave: (segment: CrmSegment) => void | Promise<void>;
  /** Shows "Count people": asks the server how many match the draft. */
  onCount?: (segment: CrmSegment) => Promise<number>;
  hideTitle?: boolean;
  operatorLabels?: Partial<CrmSegmentOperatorLabels>;
  messages?: Partial<SegmentBuilderMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children'>;

/**
 * SegmentBuilder — condition rows in groups: each row a field, a condition that suits the field's type and a value;
 * the rows of a group join with And or Or, and so do the groups (segmented controls, never a tab row). The segment in
 * words underneath. Edits stay in a draft until Save (no autosave); "Discard changes" goes back to the saved segment.
 */
export function SegmentBuilder({
  fields,
  value,
  onSave,
  onCount,
  hideTitle = false,
  operatorLabels,
  messages,
  className,
  ...rest
}: SegmentBuilderProps) {
  const m = { ...DEFAULT_SEGMENT_BUILDER_MESSAGES, ...messages };
  const ops = { ...DEFAULT_CRM_SEGMENT_OPERATOR_LABELS, ...operatorLabels };
  const uid = useId();
  const [saved, setSaved] = useState<CrmSegment>(() => value ?? emptySegment(fields));
  const [draft, setDraft] = useState<CrmSegment>(saved);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [counting, setCounting] = useState(false);

  // A new saved segment from the host replaces the draft.
  const [seenValue, setSeenValue] = useState(value);
  if (value !== seenValue) {
    setSeenValue(value);
    if (value) { setSaved(value); setDraft(value); setCount(null); }
  }

  const byKey = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields]);
  const errors = validateSegment(draft, fields);
  const errorCount = Object.keys(errors).length;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  function edit(next: CrmSegment) {
    setDraft(next);
    setCount(null);
  }

  function updateCondition(gi: number, ci: number, patch: Partial<CrmSegmentCondition>) {
    edit({
      ...draft,
      groups: draft.groups.map((g, i) =>
        i !== gi ? g : { ...g, conditions: g.conditions.map((c, j) => (j !== ci ? c : { ...c, ...patch })) },
      ),
    });
  }

  function changeField(gi: number, ci: number, key: string) {
    const f = byKey.get(key);
    const operator = f ? CRM_SEGMENT_OPERATORS[f.type][0] : 'is';
    updateCondition(gi, ci, { field: key, operator, value: '' });
  }

  function changeOperator(gi: number, ci: number, op: CrmSegmentOperator) {
    updateCondition(gi, ci, operatorNeedsValue(op) ? { operator: op } : { operator: op, value: '' });
  }

  async function save() {
    if (errorCount > 0) { setShowErrors(true); return; }
    setBusy(true);
    setSaveError(null);
    try {
      await onSave(draft);
      setSaved(draft);
      setShowErrors(false);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function runCount() {
    if (!onCount) return;
    if (errorCount > 0) { setShowErrors(true); return; }
    setCounting(true);
    try {
      setCount(await onCount(draft));
    } finally {
      setCounting(false);
    }
  }

  const joinItems = [{ value: 'and', label: m.and }, { value: 'or', label: m.or }];
  const summary = describeSegment(draft, fields, { and: m.and.toLowerCase(), or: m.or.toLowerCase(), operators: ops });

  return (
    <section aria-label={m.title} className={cn('crm-segment-builder space-y-4', className)} {...rest}>
      {!hideTitle && <h3 className="text-base font-semibold text-text-primary">{m.title}</h3>}

      {draft.groups.length > 1 && (
        <fieldset className="flex flex-wrap items-center gap-3" data-part="groups-join">
          <legend className="float-start me-3 text-sm text-text-secondary">{m.groupsJoin}</legend>
          <ButtonGroup size="sm" items={joinItems} value={draft.join} onChange={(v) => edit({ ...draft, join: v as CrmSegmentJoin })} />
        </fieldset>
      )}

      <ol className="space-y-3">
        {draft.groups.map((group, gi) => (
          <li key={group.id} className="space-y-3">
            {gi > 0 && (
              <p className="text-center text-xs font-semibold uppercase tracking-wide text-text-secondary" data-part="group-join-word">
                {draft.join === 'and' ? m.and : m.or}
              </p>
            )}
            <fieldset className="rounded-xl border border-border bg-surface-raised p-4 space-y-3" data-part="group" data-join={group.join}>
              <legend className="px-1 text-sm font-semibold text-text-primary">{fillCrmText(m.group, { n: gi + 1 })}</legend>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {group.conditions.length > 1 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-text-secondary" id={`${uid}-g${gi}-join`}>{m.rowsJoin}</span>
                    <div role="group" aria-labelledby={`${uid}-g${gi}-join`}>
                      <ButtonGroup
                        size="xs"
                        items={joinItems}
                        value={group.join}
                        onChange={(v) => edit({ ...draft, groups: draft.groups.map((g, i) => (i === gi ? { ...g, join: v as CrmSegmentJoin } : g)) })}
                      />
                    </div>
                  </div>
                ) : <span />}
                {draft.groups.length > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => edit({ ...draft, groups: draft.groups.filter((_, i) => i !== gi) })}
                    aria-label={fillCrmText(m.removeGroup, { n: gi + 1 })}
                    iconLeft={<FontAwesomeIcon icon={faTrash} className="h-3.5 w-3.5" aria-hidden="true" />}
                  />
                )}
              </div>

              {group.conditions.length === 0 && <p className="text-sm text-text-secondary">{m.noConditions}</p>}
              <ol className="space-y-2">
                {group.conditions.map((c, ci) => {
                  const field = byKey.get(c.field);
                  const err = showErrors ? errors[c.id] : undefined;
                  const base = `${uid}-g${gi}-c${ci}`;
                  const n = ci + 1;
                  return (
                    <li key={c.id} className="space-y-2" data-part="condition">
                      {ci > 0 && (
                        <span className="inline-block rounded-full bg-surface-sunken px-2 py-0.5 text-[11px] font-semibold uppercase text-text-primary" data-part="join-word">
                          {group.join === 'and' ? m.and : m.or}
                        </span>
                      )}
                      <div className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                        <Select
                          id={`${base}-field`}
                          label={ci === 0 ? m.field : `${m.field} ${n}`}
                          hideLabel={ci > 0}
                          value={c.field}
                          onChange={(e) => changeField(gi, ci, e.target.value)}
                          options={[...(field ? [] : [{ value: '', label: m.choose }]), ...fields.map((f) => ({ value: f.key, label: f.label }))]}
                          error={err === 'field' ? m.errField : undefined}
                        />
                        <Select
                          id={`${base}-op`}
                          label={ci === 0 ? m.operator : `${m.operator} ${n}`}
                          hideLabel={ci > 0}
                          value={c.operator}
                          onChange={(e) => changeOperator(gi, ci, e.target.value as CrmSegmentOperator)}
                          options={(field ? CRM_SEGMENT_OPERATORS[field.type] : []).map((op) => ({ value: op, label: ops[op] }))}
                          error={err === 'operator' ? m.errOperator : undefined}
                          disabled={!field}
                        />
                        {field && operatorNeedsValue(c.operator) ? (
                          field.type === 'choice' && c.operator !== 'contains' ? (
                            <Select
                              id={`${base}-value`}
                              label={ci === 0 ? m.value : `${m.value} ${n}`}
                              hideLabel={ci > 0}
                              value={c.value}
                              onChange={(e) => updateCondition(gi, ci, { value: e.target.value })}
                              options={[{ value: '', label: m.choose }, ...(field.options ?? [])]}
                              error={err ? m[ERROR_KEY[err]] : undefined}
                            />
                          ) : (
                            <Input
                              id={`${base}-value`}
                              label={ci === 0 ? m.value : `${m.value} ${n}`}
                              hideLabel={ci > 0}
                              type={c.operator === 'in_last_days' || field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                              value={c.value}
                              onChange={(e) => updateCondition(gi, ci, { value: e.target.value })}
                              error={err ? m[ERROR_KEY[err]] : undefined}
                            />
                          )
                        ) : (
                          <span aria-hidden="true" />
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className={ci === 0 ? 'sm:mt-6' : undefined}
                          onClick={() =>
                            edit({
                              ...draft,
                              groups: draft.groups.map((g, i) => (i === gi ? { ...g, conditions: g.conditions.filter((_, j) => j !== ci) } : g)),
                            })
                          }
                          aria-label={fillCrmText(m.removeCondition, { n })}
                          iconLeft={<FontAwesomeIcon icon={faTrash} className="h-3.5 w-3.5" aria-hidden="true" />}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  edit({ ...draft, groups: draft.groups.map((g, i) => (i === gi ? { ...g, conditions: [...g.conditions, newCondition(fields)] } : g)) })
                }
                iconLeft={<FontAwesomeIcon icon={faPlus} className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {m.addCondition}
              </Button>
            </fieldset>
          </li>
        ))}
      </ol>

      <Button
        variant="outline"
        size="sm"
        onClick={() => edit({ ...draft, groups: [...draft.groups, newGroup(fields)] })}
        iconLeft={<FontAwesomeIcon icon={faPlus} className="h-3.5 w-3.5" aria-hidden="true" />}
      >
        {m.addGroup}
      </Button>

      <div className="rounded-lg bg-surface-sunken px-3 py-2 text-sm" data-part="summary">
        <span className="font-medium text-text-primary">{m.summary}: </span>
        <span className="text-text-primary">{summary || m.noConditions}</span>
      </div>

      {showErrors && errorCount > 0 && <AlertBanner variant="error" message={fillCrmText(m.fixErrors, { count: errorCount })} />}
      {saveError && <AlertBanner variant="error" message={saveError} />}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
        <span className="me-auto text-xs text-text-secondary" role="status">
          {count !== null ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-text-primary">
              <FontAwesomeIcon icon={faUsers} className="h-3.5 w-3.5" aria-hidden="true" />
              {fillCrmText(m.matches, { count })}
            </span>
          ) : dirty ? m.unsaved : null}
        </span>
        {onCount && (
          <Button variant="outline" size="sm" onClick={() => void runCount()} loading={counting}>{m.count}</Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => { setDraft(saved); setShowErrors(false); setCount(null); }} disabled={!dirty || busy}>
          {m.cancel}
        </Button>
        <Button size="sm" onClick={() => void save()} loading={busy} disabled={!dirty || busy}>{m.save}</Button>
      </div>
    </section>
  );
}
