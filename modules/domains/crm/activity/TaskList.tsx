'use client';
import { useState } from 'react';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Avatar } from '@/modules/ui/Avatar';
import { Badge } from '@/modules/ui/Badge';
import { ConfirmDialog } from '@/modules/ui/ConfirmDialog';
import { DataTable } from '@/modules/ui/Table/DataTable';
import type { Column, DataTableFilterField, DataTableRowAction } from '@/modules/ui/Table/types';
import { dueState, fillCrmText, formatCrmDateTime, toCrmDate, type CrmDueState } from '../format';
import type { CrmTask, CrmTaskKind, CrmTaskPriority } from '../types';

export type TaskListMessages = {
  title: string;
  done: string;
  subject: string;
  kind: string;
  due: string;
  owner: string;
  priority: string;
  state: string;
  overdue: string;
  today: string;
  upcoming: string;
  completed: string;
  task: string;
  call: string;
  meeting: string;
  email: string;
  low: string;
  normal: string;
  high: string;
  /** `{subject}` */
  markDone: string;
  /** `{subject}` */
  markOpen: string;
  open: string;
  edit: string;
  delete: string;
  deleteTitle: string;
  /** `{subject}` */
  deleteMessage: string;
  cancel: string;
  empty: string;
  noOwner: string;
};

export const DEFAULT_TASK_LIST_MESSAGES: TaskListMessages = {
  title: 'Tasks',
  done: 'Done',
  subject: 'Task',
  kind: 'Type',
  due: 'Due',
  owner: 'Owner',
  priority: 'Priority',
  state: 'When',
  overdue: 'Overdue',
  today: 'Today',
  upcoming: 'Upcoming',
  completed: 'Done',
  task: 'Task',
  call: 'Call',
  meeting: 'Meeting',
  email: 'E-mail',
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  markDone: 'Mark “{subject}” done',
  markOpen: 'Mark “{subject}” not done',
  open: 'Open',
  edit: 'Edit',
  delete: 'Delete',
  deleteTitle: 'Delete task',
  deleteMessage: '“{subject}” is deleted from the list and the calendar.',
  cancel: 'Cancel',
  empty: 'No tasks.',
  noOwner: '—',
};

const STATE_VARIANT: Record<CrmDueState, 'error' | 'warning' | 'neutral' | 'success'> = {
  overdue: 'error', today: 'warning', upcoming: 'neutral', done: 'success',
};
const PRIORITY_RANK: Record<CrmTaskPriority, number> = { high: 0, normal: 1, low: 2 };
const PRIORITY_VARIANT: Record<CrmTaskPriority, 'error' | 'neutral' | 'info'> = { high: 'error', normal: 'neutral', low: 'info' };

type Row = CrmTask & { state: CrmDueState } & Record<string, unknown>;

export type TaskListProps = {
  tasks: CrmTask[];
  /** The server's "now" (overdue / today are judged against it, in `timeZone`). */
  now: string | Date | number;
  timeZone?: string;
  locale?: string;
  /** Ticks a task done or open again (at once: nothing is lost, the tick undoes it). */
  onToggleDone?: (task: CrmTask, done: boolean) => void | Promise<void>;
  onOpen?: (task: CrmTask) => void;
  onEdit?: (task: CrmTask) => void;
  /** Called after the ConfirmDialog; a rejected promise keeps it open with the error. */
  onDelete?: (task: CrmTask) => void | Promise<void>;
  /** Hides the owner column ("My day": every row is the viewer's). */
  hideOwner?: boolean;
  /** The "When" filter's starting value (`overdue`, `today`, `upcoming`, `done`). */
  defaultState?: CrmDueState;
  title?: React.ReactNode | null;
  headerActions?: React.ReactNode;
  messages?: Partial<TaskListMessages>;
  className?: string;
};

/**
 * TaskList — tasks, calls, meetings and e-mails to do, in a DataTable: done tick, subject with what it belongs to,
 * type, due time with its state (overdue, today, upcoming, done against the server's `now`), owner and priority.
 * Search, sort, paging, and filters by state, type, owner and priority. Delete goes through the ConfirmDialog.
 */
export function TaskList({
  tasks,
  now,
  timeZone,
  locale = 'en-US',
  onToggleDone,
  onOpen,
  onEdit,
  onDelete,
  hideOwner = false,
  defaultState,
  title,
  headerActions,
  messages,
  className,
}: TaskListProps) {
  const m = { ...DEFAULT_TASK_LIST_MESSAGES, ...messages };
  const [deleting, setDeleting] = useState<CrmTask | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | undefined>();

  const rows: Row[] = tasks.map((t) => ({ ...t, state: dueState(t.dueAt, now, t.doneAt, timeZone) }));
  const stateLabel = (s: CrmDueState) => (s === 'done' ? m.completed : m[s]);
  const kindLabel = (k: CrmTaskKind) => m[k];
  const owners = Array.from(new Map(tasks.filter((t) => t.owner).map((t) => [t.owner!.id, t.owner!.name])));

  async function confirmDelete() {
    if (!deleting || !onDelete) return;
    setBusy(true);
    setDialogError(undefined);
    try {
      await onDelete(deleting);
      setDeleting(null);
    } catch (e) {
      setDialogError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const columns: Column<Row>[] = [];
  if (onToggleDone) {
    columns.push({
      key: 'done',
      header: <span className="sr-only">{m.done}</span>,
      searchable: false,
      hideable: false,
      width: '3rem',
      render: (r) => {
        const done = r.state === 'done';
        return (
          <button
            type="button"
            aria-pressed={done}
            aria-label={fillCrmText(done ? m.markOpen : m.markDone, { subject: r.subject })}
            onClick={() => void onToggleDone(r, !done)}
            className={cn(
              'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
              done ? 'text-success-fg' : 'text-text-secondary hover:text-primary',
            )}
          >
            {done ? (
              <FontAwesomeIcon icon={faCircleCheck} className="h-4 w-4" aria-hidden="true" />
            ) : (
              <span className="h-4 w-4 rounded-full border-2 border-current" aria-hidden="true" />
            )}
          </button>
        );
      },
    });
  }
  columns.push(
    {
      key: 'subject',
      header: m.subject,
      sortable: true,
      hideable: false,
      searchValue: (r) => [r.subject, r.related?.label].filter(Boolean).join(' '),
      render: (r) => (
        <div className="min-w-0">
          {onOpen ? (
            <button
              type="button"
              onClick={() => onOpen(r)}
              className={cn(
                'text-start font-medium rounded hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
                r.state === 'done' ? 'text-text-secondary line-through' : 'text-text-primary',
              )}
            >
              {r.subject}
            </button>
          ) : (
            <p className={cn('font-medium', r.state === 'done' ? 'text-text-secondary line-through' : 'text-text-primary')}>{r.subject}</p>
          )}
          {r.related && (
            <p className="truncate text-xs text-text-secondary">
              {r.related.href ? (
                <a href={r.related.href} className="hover:text-text-primary hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
                  {r.related.label}
                </a>
              ) : (
                r.related.label
              )}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'kind',
      header: m.kind,
      sortable: true,
      hideBelow: 'sm',
      searchValue: (r) => kindLabel(r.kind ?? 'task'),
      sortValue: (r) => kindLabel(r.kind ?? 'task'),
      render: (r) => <span className="text-sm text-text-secondary">{kindLabel(r.kind ?? 'task')}</span>,
    },
    {
      key: 'dueAt',
      header: m.due,
      sortable: true,
      searchable: false,
      sortValue: (r) => toCrmDate(r.dueAt)?.getTime() ?? null,
      render: (r) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm tabular-nums text-text-primary">{formatCrmDateTime(r.dueAt, locale, timeZone)}</span>
          <Badge variant={STATE_VARIANT[r.state]} size="sm" className="w-fit">{stateLabel(r.state)}</Badge>
        </div>
      ),
    },
  );
  if (!hideOwner) {
    columns.push({
      key: 'owner',
      header: m.owner,
      sortable: true,
      hideBelow: 'md',
      sortValue: (r) => r.owner?.name ?? '',
      searchValue: (r) => r.owner?.name ?? '',
      render: (r) =>
        r.owner ? (
          <span className="inline-flex items-center gap-2 text-sm text-text-primary">
            <Avatar name={r.owner.name} src={r.owner.avatar} size="xs" />
            {r.owner.name}
          </span>
        ) : (
          <span className="text-text-secondary">{m.noOwner}</span>
        ),
    });
  }
  columns.push({
    key: 'priority',
    header: m.priority,
    sortable: true,
    hideBelow: 'md',
    sortValue: (r) => PRIORITY_RANK[r.priority ?? 'normal'],
    searchValue: (r) => m[r.priority ?? 'normal'],
    render: (r) => <Badge variant={PRIORITY_VARIANT[r.priority ?? 'normal']} size="sm">{m[r.priority ?? 'normal']}</Badge>,
  });

  const kinds = Array.from(new Set(tasks.map((t) => t.kind ?? 'task')));
  const filterFields: DataTableFilterField<Row>[] = [
    {
      id: 'state',
      label: m.state,
      type: 'radio',
      placement: 'toolbar',
      anyLabel: m.title,
      options: (['overdue', 'today', 'upcoming', 'done'] as CrmDueState[]).map((s) => ({ value: s, label: stateLabel(s) })),
      defaultValue: defaultState ?? null,
    },
  ];
  if (kinds.length > 1) {
    filterFields.push({
      id: 'kind',
      label: m.kind,
      type: 'checkboxes',
      options: kinds.map((k) => ({ value: k, label: kindLabel(k) })),
      match: (r, v) => !Array.isArray(v) || v.length === 0 || (v as string[]).includes(r.kind ?? 'task'),
    });
  }
  if (!hideOwner && owners.length > 1) {
    filterFields.push({
      id: 'owner',
      label: m.owner,
      type: 'select',
      options: owners.map(([value, label]) => ({ value, label })),
      match: (r, v) => !v || r.owner?.id === v,
    });
  }
  filterFields.push({
    id: 'priority',
    label: m.priority,
    type: 'select',
    options: (['high', 'normal', 'low'] as CrmTaskPriority[]).map((p) => ({ value: p, label: m[p] })),
    match: (r, v) => !v || (r.priority ?? 'normal') === v,
  });

  const rowActions: DataTableRowAction<Row>[] = [];
  if (onOpen) rowActions.push({ id: 'open', label: m.open, onClick: (r) => onOpen(r) });
  if (onEdit) rowActions.push({ id: 'edit', label: m.edit, onClick: (r) => onEdit(r) });
  if (onDelete) rowActions.push({ id: 'delete', label: m.delete, destructive: true, group: 'danger', onClick: (r) => setDeleting(r) });

  return (
    <div className={cn('crm-task-list', className)}>
      <DataTable<Row>
        mode="paginated"
        title={title === undefined ? m.title : title ?? undefined}
        headerActions={headerActions}
        columns={columns}
        rows={rows}
        rowId={(r) => r.id}
        searchable
        filterFields={filterFields}
        defaultSort={[{ key: 'dueAt', dir: 'asc' }]}
        rowActions={rowActions.length ? rowActions : undefined}
        rowClassName={(r) => (r.state === 'overdue' ? 'bg-error-subtle/40' : undefined)}
        emptyMessage={m.empty}
        pageSize={10}
      />
      <ConfirmDialog
        open={deleting !== null}
        tone="danger"
        title={m.deleteTitle}
        message={deleting ? fillCrmText(m.deleteMessage, { subject: deleting.subject }) : undefined}
        confirmLabel={m.delete}
        cancelLabel={m.cancel}
        busy={busy}
        error={dialogError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => { setDeleting(null); setDialogError(undefined); }}
      />
    </div>
  );
}

/** The tasks of one state against `now` ("My day" counts). */
export function countTasksByState(tasks: CrmTask[], now: string | Date | number, timeZone?: string): Record<CrmDueState, number> {
  const out: Record<CrmDueState, number> = { overdue: 0, today: 0, upcoming: 0, done: 0 };
  for (const t of tasks) out[dueState(t.dueAt, now, t.doneAt, timeZone)] += 1;
  return out;
}

