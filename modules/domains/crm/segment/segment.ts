import type {
  CrmSegment,
  CrmSegmentCondition,
  CrmSegmentField,
  CrmSegmentFieldType,
  CrmSegmentGroup,
  CrmSegmentOperator,
} from '../types';

/** The operators each field type offers, in menu order. */
export const CRM_SEGMENT_OPERATORS: Record<CrmSegmentFieldType, CrmSegmentOperator[]> = {
  text: ['is', 'is_not', 'contains', 'is_set', 'is_empty'],
  number: ['eq', 'gt', 'lt', 'is_set', 'is_empty'],
  choice: ['is', 'is_not', 'is_set', 'is_empty'],
  date: ['before', 'after', 'in_last_days', 'is_set', 'is_empty'],
  boolean: ['is_true', 'is_false'],
};

const NO_VALUE: CrmSegmentOperator[] = ['is_set', 'is_empty', 'is_true', 'is_false'];

export function operatorNeedsValue(op: CrmSegmentOperator): boolean {
  return !NO_VALUE.includes(op);
}

let seq = 0;
/** A fresh id for a condition or a group (unique within the page). */
export function segmentId(prefix: string): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

export function newCondition(fields: CrmSegmentField[]): CrmSegmentCondition {
  const field = fields[0];
  return {
    id: segmentId('c'),
    field: field?.key ?? '',
    operator: field ? CRM_SEGMENT_OPERATORS[field.type][0] : 'is',
    value: '',
  };
}

export function newGroup(fields: CrmSegmentField[], join: CrmSegment['join'] = 'and'): CrmSegmentGroup {
  return { id: segmentId('g'), join, conditions: [newCondition(fields)] };
}

export function emptySegment(fields: CrmSegmentField[]): CrmSegment {
  return { join: 'and', groups: [newGroup(fields)] };
}

export type CrmSegmentErrorCode = 'field' | 'operator' | 'value' | 'number' | 'date';

/** Problems per condition id: an unknown field, an operator the field does not take, a missing or malformed value. */
export function validateSegment(segment: CrmSegment, fields: CrmSegmentField[]): Record<string, CrmSegmentErrorCode> {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const errors: Record<string, CrmSegmentErrorCode> = {};
  for (const group of segment.groups) {
    for (const c of group.conditions) {
      const field = byKey.get(c.field);
      if (!field) { errors[c.id] = 'field'; continue; }
      if (!CRM_SEGMENT_OPERATORS[field.type].includes(c.operator)) { errors[c.id] = 'operator'; continue; }
      if (!operatorNeedsValue(c.operator)) continue;
      const v = c.value.trim();
      if (!v) { errors[c.id] = 'value'; continue; }
      if ((field.type === 'number' || c.operator === 'in_last_days') && !Number.isFinite(Number(v))) { errors[c.id] = 'number'; continue; }
      if (field.type === 'date' && c.operator !== 'in_last_days' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errors[c.id] = 'date';
    }
  }
  return errors;
}

export type CrmSegmentOperatorLabels = Record<CrmSegmentOperator, string>;

export const DEFAULT_CRM_SEGMENT_OPERATOR_LABELS: CrmSegmentOperatorLabels = {
  is: 'is',
  is_not: 'is not',
  contains: 'contains',
  eq: 'equals',
  gt: 'is more than',
  lt: 'is less than',
  before: 'is before',
  after: 'is after',
  in_last_days: 'in the last … days',
  is_true: 'is yes',
  is_false: 'is no',
  is_set: 'has a value',
  is_empty: 'is empty',
};

/** One line in words: "(Country is Netherlands and Orders is more than 2) or (Tag is VIP)". */
export function describeSegment(
  segment: CrmSegment,
  fields: CrmSegmentField[],
  words: { and: string; or: string; operators?: Partial<CrmSegmentOperatorLabels> } = { and: 'and', or: 'or' },
): string {
  const ops = { ...DEFAULT_CRM_SEGMENT_OPERATOR_LABELS, ...words.operators };
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const valueText = (c: CrmSegmentCondition) => {
    const f = byKey.get(c.field);
    if (!operatorNeedsValue(c.operator)) return '';
    const label = f?.options?.find((o) => o.value === c.value)?.label ?? c.value;
    return c.operator === 'in_last_days' ? ` ${ops.in_last_days.replace('…', label)}` : ` ${label}`;
  };
  const cond = (c: CrmSegmentCondition) => {
    const name = byKey.get(c.field)?.label ?? c.field;
    return c.operator === 'in_last_days' ? `${name}${valueText(c)}` : `${name} ${ops[c.operator]}${valueText(c)}`;
  };
  const groups = segment.groups
    .filter((g) => g.conditions.length > 0)
    .map((g) => {
      const text = g.conditions.map(cond).join(` ${words[g.join]} `);
      return segment.groups.length > 1 && g.conditions.length > 1 ? `(${text})` : text;
    });
  return groups.join(` ${words[segment.join]} `);
}

const DAY_MS = 86_400_000;

function matchCondition(c: CrmSegmentCondition, value: unknown, now: number): boolean {
  const empty = value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
  if (c.operator === 'is_set') return !empty;
  if (c.operator === 'is_empty') return empty;
  if (c.operator === 'is_true') return value === true;
  if (c.operator === 'is_false') return value === false || empty;
  if (empty) return c.operator === 'is_not';
  const list = Array.isArray(value) ? value.map(String) : [String(value)];
  switch (c.operator) {
    case 'is': return list.some((v) => v.toLowerCase() === c.value.toLowerCase());
    case 'is_not': return !list.some((v) => v.toLowerCase() === c.value.toLowerCase());
    case 'contains': return list.some((v) => v.toLowerCase().includes(c.value.toLowerCase()));
    case 'eq': return Number(value) === Number(c.value);
    case 'gt': return Number(value) > Number(c.value);
    case 'lt': return Number(value) < Number(c.value);
    case 'before': return Date.parse(String(value)) < Date.parse(c.value);
    case 'after': return Date.parse(String(value)) > Date.parse(c.value);
    case 'in_last_days': {
      const t = Date.parse(String(value));
      return Number.isFinite(t) && t <= now && t >= now - Number(c.value) * DAY_MS;
    }
    default:
      return false;
  }
}

/**
 * Whether a record (field key → value; a list for multi-valued fields such as tags) is in the segment. The server does
 * this for real (kui-crm's pure Segment class mirrors it); here it powers previews and tests.
 */
export function matchesSegment(
  segment: CrmSegment,
  fields: CrmSegmentField[],
  record: Record<string, unknown>,
  now: number = Date.now(),
): boolean {
  const known = new Set(fields.map((f) => f.key));
  const groups = segment.groups.filter((g) => g.conditions.length > 0);
  if (groups.length === 0) return false;
  const groupMatch = (g: CrmSegmentGroup) => {
    const results = g.conditions.map((c) => known.has(c.field) && matchCondition(c, record[c.field], now));
    return g.join === 'and' ? results.every(Boolean) : results.some(Boolean);
  };
  return segment.join === 'and' ? groups.every(groupMatch) : groups.some(groupMatch);
}
