'use client';
import { useId, useState } from 'react';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBoxOpen, faBarcode, faClock, faLock, faPaperPlane } from '@fortawesome/free-solid-svg-icons';
import { cn } from '@/libs/utils/cn';
import { AlertBanner } from '@/modules/ui/AlertBanner';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { ButtonGroup } from '@/modules/ui/ButtonGroup';
import { ChatThread, type ChatThreadMessage } from '@/modules/ui/ChatThread';
import { Select } from '@/modules/ui/Select';
import { Textarea } from '@/modules/ui/Textarea';
import { fillCrmText, formatCrmDateTime, hoursUntil } from '../format';
import type { CrmCannedReply, CrmCase, CrmCaseMessage, CrmCasePriority, CrmCaseStatus } from '../types';

export type CaseThreadMessages = {
  conversation: string;
  new: string;
  open: string;
  waiting: string;
  resolved: string;
  closed: string;
  low: string;
  normal: string;
  high: string;
  urgent: string;
  /** `{priority}` */
  priority: string;
  status: string;
  apply: string;
  /** `{hours}` */
  slaDue: string;
  /** `{hours}` */
  slaMissed: string;
  internalNote: string;
  composeMode: string;
  reply: string;
  note: string;
  canned: string;
  noCanned: string;
  replyLabel: string;
  noteLabel: string;
  replyHint: string;
  noteHint: string;
  send: string;
  addNote: string;
  required: string;
  empty: string;
  customer: string;
};

export const DEFAULT_CASE_THREAD_MESSAGES: CaseThreadMessages = {
  conversation: 'Conversation',
  new: 'New',
  open: 'Open',
  waiting: 'Waiting on customer',
  resolved: 'Resolved',
  closed: 'Closed',
  low: 'Low',
  normal: 'Normal',
  high: 'High',
  urgent: 'Urgent',
  priority: '{priority} priority',
  status: 'Status',
  apply: 'Apply',
  slaDue: 'Next reply due in {hours} h',
  slaMissed: 'Reply overdue by {hours} h',
  internalNote: 'Internal note',
  composeMode: 'Message type',
  reply: 'Reply to customer',
  note: 'Internal note',
  canned: 'Canned reply',
  noCanned: 'None',
  replyLabel: 'Reply',
  noteLabel: 'Note (staff only)',
  replyHint: 'E-mailed to the customer and shown in their Support section, where they answer.',
  noteHint: 'Never shown to the customer.',
  send: 'Send reply',
  addNote: 'Add note',
  required: 'Write a message first.',
  empty: 'No messages yet.',
  customer: 'Customer',
};

export const CRM_CASE_STATUS_VARIANT: Record<CrmCaseStatus, 'info' | 'primary' | 'warning' | 'success' | 'neutral'> = {
  new: 'info', open: 'primary', waiting: 'warning', resolved: 'success', closed: 'neutral',
};
const PRIORITY_VARIANT: Record<CrmCasePriority, 'neutral' | 'info' | 'warning' | 'error'> = {
  low: 'neutral', normal: 'info', high: 'warning', urgent: 'error',
};
const STATUSES: CrmCaseStatus[] = ['new', 'open', 'waiting', 'resolved', 'closed'];

export type CaseThreadProps = {
  caseInfo: CrmCase;
  thread: CrmCaseMessage[];
  cannedReplies?: CrmCannedReply[];
  /** Sends a reply or adds an internal note; a rejected promise keeps the text and shows the error. */
  onSend?: (entry: { body: string; internal: boolean }) => void | Promise<void>;
  /** Changes the status on Apply (never on pick). */
  onStatusChange?: (status: CrmCaseStatus) => void | Promise<void>;
  /** The server's "now", for the SLA line. */
  now?: string | Date | number;
  locale?: string;
  timeZone?: string;
  messages?: Partial<CaseThreadMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children'>;

/**
 * CaseThread — a service case: number, subject, status and priority, the customer, the order or serial it is about,
 * the SLA, and the conversation (staff on one side, the customer on the other, internal notes marked and never
 * shown to the customer). The composer switches between a reply and an internal note with a segmented control,
 * offers canned replies and sends on its button only. The status changes on Apply.
 */
export function CaseThread({
  caseInfo,
  thread,
  cannedReplies,
  onSend,
  onStatusChange,
  now,
  locale = 'en-US',
  timeZone,
  messages,
  className,
  ...rest
}: CaseThreadProps) {
  const m = { ...DEFAULT_CASE_THREAD_MESSAGES, ...messages };
  const uid = useId();
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [body, setBody] = useState('');
  const [canned, setCanned] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<CrmCaseStatus>(caseInfo.status);
  const [applying, setApplying] = useState(false);

  const [seenStatus, setSeenStatus] = useState(caseInfo.status);
  if (caseInfo.status !== seenStatus) { setSeenStatus(caseInfo.status); setStatus(caseInfo.status); }

  const slaHours = now !== undefined && caseInfo.slaDueAt && caseInfo.status !== 'resolved' && caseInfo.status !== 'closed'
    ? hoursUntil(caseInfo.slaDueAt, now)
    : null;

  const items: ChatThreadMessage[] = thread.map((msg) => ({
    id: msg.id,
    author: { name: msg.author, avatarUrl: msg.avatar },
    side: msg.from === 'staff' ? 'own' : 'other',
    body: <span className="whitespace-pre-line">{msg.body}</span>,
    at: msg.at,
    status: msg.internal ? (
      <Badge variant="warning" size="sm" className="gap-1">
        <FontAwesomeIcon icon={faLock} className="h-2.5 w-2.5" aria-hidden="true" />
        {m.internalNote}
      </Badge>
    ) : undefined,
  }));

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!onSend || sending) return;
    if (!body.trim()) { setFieldError(m.required); return; }
    setSending(true);
    setSendError(null);
    try {
      await onSend({ body: body.trim(), internal: mode === 'note' });
      setBody('');
      setCanned('');
    } catch (err) {
      setSendError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  }

  async function apply() {
    if (!onStatusChange) return;
    setApplying(true);
    try {
      await onStatusChange(status);
    } finally {
      setApplying(false);
    }
  }

  const composer = onSend ? (
    <form onSubmit={send} className="space-y-3 border-t border-border p-4" noValidate data-mode={mode}>
      <fieldset>
        <legend className="sr-only">{m.composeMode}</legend>
        <ButtonGroup
          size="sm"
          value={mode}
          onChange={(v) => { setMode(v as 'reply' | 'note'); setFieldError(undefined); }}
          items={[{ value: 'reply', label: m.reply }, { value: 'note', label: m.note }]}
        />
      </fieldset>
      {mode === 'reply' && cannedReplies && cannedReplies.length > 0 && (
        <Select
          id={`${uid}-canned`}
          label={m.canned}
          value={canned}
          onChange={(e) => {
            setCanned(e.target.value);
            const reply = cannedReplies.find((r) => r.id === e.target.value);
            if (reply) { setBody(reply.body); setFieldError(undefined); }
          }}
          options={[{ value: '', label: m.noCanned }, ...cannedReplies.map((r) => ({ value: r.id, label: r.label }))]}
        />
      )}
      <Textarea
        id={`${uid}-body`}
        label={mode === 'reply' ? m.replyLabel : m.noteLabel}
        rows={4}
        required
        value={body}
        onChange={(e) => { setBody(e.target.value); setFieldError(undefined); }}
        error={fieldError}
        hint={mode === 'reply' ? m.replyHint : m.noteHint}
        className={mode === 'note' ? '[&_textarea]:bg-warning-subtle/40' : undefined}
      />
      {sendError && <AlertBanner variant="error" message={sendError} />}
      <div className="flex justify-end">
        <Button
          type="submit"
          size="sm"
          variant={mode === 'note' ? 'secondary' : 'primary'}
          loading={sending}
          iconLeft={<FontAwesomeIcon icon={mode === 'note' ? faLock : faPaperPlane} className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          {mode === 'note' ? m.addNote : m.send}
        </Button>
      </div>
    </form>
  ) : undefined;

  return (
    <section
      aria-label={`${caseInfo.number} ${caseInfo.subject}`}
      className={cn('crm-case-thread flex flex-col overflow-hidden rounded-xl border border-border bg-surface-raised', className)}
      data-status={caseInfo.status}
      {...rest}
    >
      <header className="space-y-2 border-b border-border p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-text-secondary tabular-nums">{caseInfo.number}</p>
            <h3 className="text-base font-semibold text-text-primary">{caseInfo.subject}</h3>
            <p className="text-sm text-text-secondary">
              {m.customer}: <span className="text-text-primary">{caseInfo.customer}</span>
              {caseInfo.category ? ` · ${caseInfo.category}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={CRM_CASE_STATUS_VARIANT[caseInfo.status]} size="md">{m[caseInfo.status]}</Badge>
            <Badge variant={PRIORITY_VARIANT[caseInfo.priority]} size="md">{fillCrmText(m.priority, { priority: m[caseInfo.priority] })}</Badge>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary">
          {caseInfo.order && <CaseLink icon={faBoxOpen} link={caseInfo.order} />}
          {caseInfo.serial && <CaseLink icon={faBarcode} link={caseInfo.serial} />}
          {slaHours !== null && (
            slaHours < 0 ? (
              <Badge variant="error" size="sm" className="gap-1" data-part="sla">
                <FontAwesomeIcon icon={faClock} className="h-2.5 w-2.5" aria-hidden="true" />
                {fillCrmText(m.slaMissed, { hours: -slaHours })}
              </Badge>
            ) : (
              <span className="inline-flex items-center gap-1" data-part="sla">
                <FontAwesomeIcon icon={faClock} className="h-3 w-3" aria-hidden="true" />
                {fillCrmText(m.slaDue, { hours: slaHours })}
                {caseInfo.slaDueAt && <span className="sr-only">{formatCrmDateTime(caseInfo.slaDueAt, locale, timeZone)}</span>}
              </span>
            )
          )}
        </div>
        {onStatusChange && (
          <div className="flex flex-wrap items-end gap-2 pt-1" data-part="status">
            <Select
              id={`${uid}-status`}
              label={m.status}
              value={status}
              onChange={(e) => setStatus(e.target.value as CrmCaseStatus)}
              options={STATUSES.map((s) => ({ value: s, label: m[s] }))}
              className="w-56"
            />
            <Button variant="outline" size="sm" onClick={() => void apply()} disabled={status === caseInfo.status} loading={applying} className="mb-0.5">
              {m.apply}
            </Button>
          </div>
        )}
      </header>
      <ChatThread
        items={items}
        locale={locale}
        timeZone={timeZone}
        daySeparators
        showOwnAuthor
        emptyMessage={m.empty}
        messages={{ label: m.conversation }}
        listClassName="max-h-[28rem]"
        composer={composer}
      />
    </section>
  );
}

function CaseLink({ icon, link }: { icon: Parameters<typeof FontAwesomeIcon>[0]['icon']; link: { label: string; href?: string } }) {
  return (
    <span className="inline-flex items-center gap-1">
      <FontAwesomeIcon icon={icon} className="h-3 w-3" aria-hidden="true" />
      {link.href ? (
        <a href={link.href} className="text-primary-hover hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus">
          {link.label}
        </a>
      ) : (
        link.label
      )}
    </span>
  );
}
