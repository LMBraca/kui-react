import type { CrmMergeField, CrmMergeSide } from '../types';

export type CrmMergeChoice = Record<string, CrmMergeSide>;

const filled = (v: string | null | undefined) => v !== null && v !== undefined && v.trim() !== '';

/** Starting choice per field: the surviving side's value when it has one, else the other side's. */
export function defaultMergeChoice(fields: CrmMergeField[], survivor: CrmMergeSide = 'left'): CrmMergeChoice {
  const other: CrmMergeSide = survivor === 'left' ? 'right' : 'left';
  return Object.fromEntries(fields.map((f) => [f.key, filled(f[survivor]) || !filled(f[other]) ? survivor : other]));
}

/** The merged record's values for a choice. */
export function mergePreview(fields: CrmMergeField[], choice: CrmMergeChoice): Record<string, string | null> {
  return Object.fromEntries(fields.map((f) => [f.key, f[choice[f.key] ?? 'left']]));
}

/** Fields where both records have a value and the values differ: the ones a person must look at. */
export function mergeConflicts(fields: CrmMergeField[]): CrmMergeField[] {
  return fields.filter((f) => filled(f.left) && filled(f.right) && f.left!.trim() !== f.right!.trim());
}

/** Both sides say the same (or both are empty): nothing to choose. */
export function isSameValue(field: CrmMergeField): boolean {
  return (field.left ?? '').trim() === (field.right ?? '').trim();
}
