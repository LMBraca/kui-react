'use client';
import { useState } from 'react';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBuilding, faPlus, faShieldHalved, faUser } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { ConfirmDialog } from '@/modules/ui/ConfirmDialog';
import { DataTable } from '@/modules/ui/Table/DataTable';
import type { Column, DataTableFilterField, DataTableRowAction } from '@/modules/ui/Table/types';
import { fillCrmText, formatCrmDate, toCrmDate } from '../format';
import type { PartnerCustomer } from '../types';

export type PartnerCustomerListMessages = {
  title: string;
  name: string;
  stage: string;
  prospect: string;
  customer: string;
  kind: string;
  person: string;
  company: string;
  country: string;
  openDeals: string;
  protection: string;
  /** `{date}` */
  protectedUntil: string;
  added: string;
  add: string;
  open: string;
  edit: string;
  remove: string;
  removeTitle: string;
  /** `{name}` */
  removeMessage: string;
  cancel: string;
  empty: string;
  scopeNote: string;
};

export const DEFAULT_PARTNER_CUSTOMER_LIST_MESSAGES: PartnerCustomerListMessages = {
  title: 'My customers',
  name: 'Customer',
  stage: 'Stage',
  prospect: 'Prospect',
  customer: 'Customer',
  kind: 'Type',
  person: 'Person',
  company: 'Company',
  country: 'Country',
  openDeals: 'Open deals',
  protection: 'Deal protection',
  protectedUntil: 'Until {date}',
  added: 'Added',
  add: 'Add customer',
  open: 'Open',
  edit: 'Edit',
  remove: 'Remove from my list',
  removeTitle: 'Remove customer',
  removeMessage: '{name} is removed from your list. Your open deal registrations for them end.',
  cancel: 'Cancel',
  empty: 'You have not added any customers yet.',
  scopeNote: 'Only the customers your company added are shown here.',
};

type Row = PartnerCustomer & Record<string, unknown>;

export type PartnerCustomerListProps = {
  /** The partner's own customers only: the server scopes the list (RD-13); this part never filters by partner. */
  customers: PartnerCustomer[];
  /** The server's "now", for the protection column. */
  now?: string | Date | number;
  onAdd?: () => void;
  onOpen?: (customer: PartnerCustomer) => void;
  onEdit?: (customer: PartnerCustomer) => void;
  /** Hides the customer from this partner (RD-14: staff keep the record). After the ConfirmDialog. */
  onRemove?: (customer: PartnerCustomer) => void | Promise<void>;
  loading?: boolean;
  error?: string | null;
  locale?: string;
  title?: React.ReactNode | null;
  messages?: Partial<PartnerCustomerListMessages>;
  className?: string;
};

/**
 * PartnerCustomerList — the partner portal's "My customers": the people and companies a partner added (partner-scoped
 * data in, no staff fields such as owner, notes or other partners), in a DataTable with search, sort, paging and
 * filters by stage, type and country. "Remove from my list" goes through the ConfirmDialog and only hides the record
 * from the partner.
 */
export function PartnerCustomerList({
  customers,
  now,
  onAdd,
  onOpen,
  onEdit,
  onRemove,
  loading = false,
  error,
  locale = 'en-US',
  title,
  messages,
  className,
}: PartnerCustomerListProps) {
  const m = { ...DEFAULT_PARTNER_CUSTOMER_LIST_MESSAGES, ...messages };
  const [removing, setRemoving] = useState<PartnerCustomer | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | undefined>();
  const nowMs = now === undefined ? null : toCrmDate(now)?.getTime() ?? null;

  async function confirmRemove() {
    if (!removing || !onRemove) return;
    setBusy(true);
    setDialogError(undefined);
    try {
      await onRemove(removing);
      setRemoving(null);
    } catch (e) {
      setDialogError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const columns: Column<Row>[] = [
    {
      key: 'name',
      header: m.name,
      sortable: true,
      hideable: false,
      searchValue: (r) => [r.name, r.contact, r.email].filter(Boolean).join(' '),
      render: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className={cn('flex h-8 w-8 shrink-0 items-center justify-center bg-surface-sunken text-text-secondary', r.kind === 'company' ? 'rounded-lg' : 'rounded-full')}
          >
            <FontAwesomeIcon icon={r.kind === 'company' ? faBuilding : faUser} className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium text-text-primary">{r.name}</p>
            {(r.contact || r.email) && (
              <p className="truncate text-xs text-text-secondary">{[r.contact, r.email].filter(Boolean).join(' · ')}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'stage',
      header: m.stage,
      sortable: true,
      searchValue: (r) => m[r.stage],
      render: (r) => <Badge variant={r.stage === 'customer' ? 'success' : 'info'} size="sm">{m[r.stage]}</Badge>,
    },
    { key: 'country', header: m.country, sortable: true, hideBelow: 'sm', render: (r) => <span className="text-sm text-text-primary">{r.country}</span> },
    {
      key: 'openDeals',
      header: m.openDeals,
      sortable: true,
      searchable: false,
      align: 'right',
      hideBelow: 'md',
      sortValue: (r) => r.openDeals ?? 0,
      render: (r) => <span className="tabular-nums text-sm text-text-primary">{r.openDeals ?? 0}</span>,
    },
    {
      key: 'protectedUntil',
      header: m.protection,
      sortable: true,
      searchable: false,
      hideBelow: 'md',
      sortValue: (r) => toCrmDate(r.protectedUntil)?.getTime() ?? null,
      render: (r) => {
        const until = toCrmDate(r.protectedUntil);
        if (!until || (nowMs !== null && until.getTime() < nowMs)) return <span className="text-text-secondary">—</span>;
        return (
          <span className="inline-flex items-center gap-1 text-sm text-text-primary">
            <FontAwesomeIcon icon={faShieldHalved} className="h-3 w-3 text-text-secondary" aria-hidden="true" />
            {fillCrmText(m.protectedUntil, { date: formatCrmDate(r.protectedUntil, locale) })}
          </span>
        );
      },
    },
    {
      key: 'addedAt',
      header: m.added,
      sortable: true,
      searchable: false,
      hideBelow: 'lg',
      sortValue: (r) => toCrmDate(r.addedAt)?.getTime() ?? null,
      render: (r) => <span className="text-sm tabular-nums text-text-secondary">{formatCrmDate(r.addedAt, locale)}</span>,
    },
  ];

  const countries = Array.from(new Set(customers.map((c) => c.country).filter((c): c is string => !!c))).sort();
  const filterFields: DataTableFilterField<Row>[] = [
    { id: 'stage', label: m.stage, type: 'radio', placement: 'toolbar', options: [{ value: 'prospect', label: m.prospect }, { value: 'customer', label: m.customer }] },
    { id: 'kind', label: m.kind, type: 'select', options: [{ value: 'company', label: m.company }, { value: 'person', label: m.person }] },
  ];
  if (countries.length > 1) filterFields.push({ id: 'country', label: m.country, type: 'select', options: countries.map((c) => ({ value: c, label: c })) });

  const rowActions: DataTableRowAction<Row>[] = [];
  if (onOpen) rowActions.push({ id: 'open', label: m.open, onClick: (r) => onOpen(r) });
  if (onEdit) rowActions.push({ id: 'edit', label: m.edit, onClick: (r) => onEdit(r) });
  if (onRemove) rowActions.push({ id: 'remove', label: m.remove, destructive: true, group: 'danger', onClick: (r) => setRemoving(r) });

  return (
    <div className={cn('crm-partner-customer-list space-y-2', className)}>
      <DataTable<Row>
        mode="paginated"
        title={title === undefined ? m.title : title ?? undefined}
        subtitle={m.scopeNote}
        headerActions={onAdd ? (
          <Button size="sm" onClick={onAdd} iconLeft={<FontAwesomeIcon icon={faPlus} className="h-3.5 w-3.5" aria-hidden="true" />}>{m.add}</Button>
        ) : undefined}
        columns={columns}
        rows={customers as Row[]}
        rowId={(r) => r.id}
        searchable
        filterFields={filterFields}
        defaultSort={[{ key: 'name', dir: 'asc' }]}
        rowActions={rowActions.length ? rowActions : undefined}
        onRowClick={onOpen ? (r) => onOpen(r) : undefined}
        loading={loading}
        error={error ?? undefined}
        emptyMessage={m.empty}
        pageSize={10}
      />
      <ConfirmDialog
        open={removing !== null}
        tone="warning"
        title={m.removeTitle}
        message={removing ? fillCrmText(m.removeMessage, { name: removing.name }) : undefined}
        confirmLabel={m.remove}
        cancelLabel={m.cancel}
        busy={busy}
        error={dialogError}
        onConfirm={() => void confirmRemove()}
        onCancel={() => { setRemoving(null); setDialogError(undefined); }}
      />
    </div>
  );
}
