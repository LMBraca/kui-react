'use client';
import { useId, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCodeMerge, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { ConfirmDialog } from '@/modules/ui/ConfirmDialog';
import { Modal } from '@/modules/ui/Modal';
import { RadioGroup } from '@/modules/ui/RadioGroup';
import { fillCrmText } from '../format';
import { defaultMergeChoice, isSameValue, mergeConflicts, mergePreview, type CrmMergeChoice } from './merge';
import type { CrmMergeField, CrmMergeSide } from '../types';

export type MergeDialogMessages = {
  /** `{kind}` */
  title: string;
  description: string;
  keep: string;
  /** `{name}` */
  keepHint: string;
  /** `{count}` */
  conflicts: string;
  noConflicts: string;
  same: string;
  empty: string;
  preview: string;
  moves: string;
  review: string;
  cancel: string;
  confirmTitle: string;
  /** `{kept}`, `{merged}` */
  confirmMessage: string;
  acknowledgement: string;
  merge: string;
};

export const DEFAULT_MERGE_DIALOG_MESSAGES: MergeDialogMessages = {
  title: 'Merge {kind}',
  description: 'Choose the value to keep for each field. Fields with the same value need no choice.',
  keep: 'Record that stays',
  keepHint: '{name} keeps its id; the other one points to it.',
  conflicts: '{count} fields differ',
  noConflicts: 'No fields differ',
  same: 'Same in both',
  empty: '(empty)',
  preview: 'After the merge',
  moves: 'Moved to the record that stays',
  review: 'Review merge',
  cancel: 'Cancel',
  confirmTitle: 'Merge records',
  confirmMessage: '{merged} is merged into {kept}. Every reference moves and a merge event is written.',
  acknowledgement: 'I understand that a merge cannot be undone.',
  merge: 'Merge',
};

export type MergeDialogResult = {
  /** The side whose id survives. */
  survivor: CrmMergeSide;
  choice: CrmMergeChoice;
  values: Record<string, string | null>;
};

export type MergeDialogProps = {
  open: boolean;
  /** "people", "companies": fills the title. */
  kindLabel: string;
  left: { id: string; name: string };
  right: { id: string; name: string };
  fields: CrmMergeField[];
  /** What moves with the merge ("4 deals", "27 timeline events"), listed in the confirmation. */
  references?: string[];
  defaultSurvivor?: CrmMergeSide;
  /** After the ConfirmDialog's acknowledgement; a rejected promise keeps it open with the error. */
  onMerge: (result: MergeDialogResult) => void | Promise<void>;
  onCancel: () => void;
  messages?: Partial<MergeDialogMessages>;
};

/**
 * MergeDialog — two people or two companies side by side, one radio choice per field that differs (the same values need
 * none), the record that keeps its id, and a live preview of the result. "Review merge" opens the ConfirmDialog with
 * the preview and what moves; the merge cannot be undone, so it must be acknowledged.
 */
export function MergeDialog({
  open,
  kindLabel,
  left,
  right,
  fields,
  references,
  defaultSurvivor = 'left',
  onMerge,
  onCancel,
  messages,
}: MergeDialogProps) {
  const m = { ...DEFAULT_MERGE_DIALOG_MESSAGES, ...messages };
  const uid = useId();
  const [survivor, setSurvivor] = useState<CrmMergeSide>(defaultSurvivor);
  const [choice, setChoice] = useState<CrmMergeChoice>(() => defaultMergeChoice(fields, defaultSurvivor));
  const [touched, setTouched] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  // A new pair (or reopening) starts from the defaults again (state adjusted during render, no effect).
  const pairKey = open ? `${left.id}|${right.id}` : '';
  const [seenKey, setSeenKey] = useState(pairKey);
  if (pairKey !== seenKey) {
    setSeenKey(pairKey);
    if (open) {
      setSurvivor(defaultSurvivor);
      setChoice(defaultMergeChoice(fields, defaultSurvivor));
      setTouched([]);
      setConfirming(false);
      setError(undefined);
    }
  }

  const preview = useMemo(() => mergePreview(fields, choice), [fields, choice]);
  const conflicts = mergeConflicts(fields);
  const name = (side: CrmMergeSide) => (side === 'left' ? left.name : right.name);
  const show = (v: string | null) => (v && v.trim() ? v : m.empty);

  async function confirm() {
    setBusy(true);
    setError(undefined);
    try {
      await onMerge({ survivor, choice, values: preview });
      setConfirming(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const previewList = (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm" data-part="preview">
      {fields.map((f) => (
        <div key={f.key} className="contents">
          <dt className="text-text-secondary">{f.label}</dt>
          <dd className="min-w-0 break-words text-text-primary">{show(preview[f.key])}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <>
      <Modal
        open={open && !confirming}
        onClose={onCancel}
        title={fillCrmText(m.title, { kind: kindLabel })}
        description={m.description}
        size="full"
        scrollable
        className="max-w-5xl"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={onCancel}>{m.cancel}</Button>
            <Button
              variant="danger"
              onClick={() => setConfirming(true)}
              iconLeft={<FontAwesomeIcon icon={faCodeMerge} className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {m.review}
            </Button>
          </div>
        }
      >
        <div className="crm-merge-dialog grid gap-6 lg:grid-cols-[1fr_18rem]">
          <div className="space-y-5 min-w-0">
            <RadioGroup
              name={`${uid}-survivor`}
              legend={m.keep}
              variant="card"
              columns={2}
              value={survivor}
              onChange={(v) => {
                // Fields nobody picked follow the record that stays; picked ones keep the pick.
                const next = v as CrmMergeSide;
                const defaults = defaultMergeChoice(fields, next);
                setSurvivor(next);
                setChoice((c) => ({ ...defaults, ...Object.fromEntries(touched.map((k) => [k, c[k]])) }));
              }}
              options={(['left', 'right'] as CrmMergeSide[]).map((side) => ({
                value: side,
                label: name(side),
                hint: fillCrmText(m.keepHint, { name: name(side) }),
              }))}
            />
            <p className="flex items-center gap-2 text-sm text-text-secondary" role="status">
              {conflicts.length > 0 && <FontAwesomeIcon icon={faTriangleExclamation} className="h-3.5 w-3.5 text-warning" aria-hidden="true" />}
              {conflicts.length > 0 ? fillCrmText(m.conflicts, { count: conflicts.length }) : m.noConflicts}
            </p>
            <div className="space-y-4" data-part="fields">
              {fields.map((f) =>
                isSameValue(f) ? (
                  <div key={f.key} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg border border-dashed border-border px-3 py-2" data-field={f.key}>
                    <span className="text-sm font-medium text-text-primary">{f.label}</span>
                    <span className="text-sm text-text-secondary">{show(f.left)}</span>
                    <Badge variant="neutral" size="sm" className="ms-auto">{m.same}</Badge>
                  </div>
                ) : (
                  <RadioGroup
                    key={f.key}
                    name={`${uid}-${f.key}`}
                    legend={f.label}
                    variant="card"
                    columns={2}
                    value={choice[f.key]}
                    onChange={(v) => {
                      setChoice((c) => ({ ...c, [f.key]: v as CrmMergeSide }));
                      setTouched((t) => (t.includes(f.key) ? t : [...t, f.key]));
                    }}
                    options={(['left', 'right'] as CrmMergeSide[]).map((side) => ({
                      value: side,
                      label: show(f[side]),
                      hint: name(side),
                    }))}
                  />
                ),
              )}
            </div>
          </div>
          <aside className="space-y-3 rounded-xl border border-border bg-surface-raised p-4 lg:sticky lg:top-0 lg:self-start">
            <h3 className="text-sm font-semibold text-text-primary">{m.preview}</h3>
            <p className="text-xs text-text-secondary">{fillCrmText(m.keepHint, { name: name(survivor) })}</p>
            {previewList}
          </aside>
        </div>
      </Modal>

      <ConfirmDialog
        open={open && confirming}
        tone="danger"
        size="lg"
        title={m.confirmTitle}
        message={fillCrmText(m.confirmMessage, { kept: name(survivor), merged: name(survivor === 'left' ? 'right' : 'left') })}
        details={
          <div className="space-y-3">
            {previewList}
            {references && references.length > 0 && (
              <div>
                <p className="text-xs font-medium text-text-secondary">{m.moves}</p>
                <ul className="list-disc ps-5 text-sm text-text-primary">
                  {references.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
            )}
          </div>
        }
        acknowledgement={m.acknowledgement}
        confirmLabel={m.merge}
        cancelLabel={m.cancel}
        busy={busy}
        error={error}
        onConfirm={() => void confirm()}
        onCancel={() => { setConfirming(false); setError(undefined); }}
      />
    </>
  );
}
