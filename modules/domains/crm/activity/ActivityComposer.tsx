'use client';
import { useId, useState } from 'react';
import type React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faListCheck, faMessage, faNoteSticky, faPhone } from '@fortawesome/free-solid-svg-icons';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { cn } from '@/libs/utils/cn';
import { AlertBanner } from '@/modules/ui/AlertBanner';
import { Button } from '@/modules/ui/Button';
import { ButtonGroup } from '@/modules/ui/ButtonGroup';
import { Input } from '@/modules/ui/Input';
import { Select } from '@/modules/ui/Select';
import { Textarea } from '@/modules/ui/Textarea';
import { fillCrmText } from '../format';
import type { CrmCallOutcome, CrmComposerMode } from '../types';

export type ActivityComposerValue =
  | { mode: 'note'; body: string }
  | { mode: 'task'; subject: string; dueAt: string; body: string }
  | { mode: 'call'; subject: string; outcome: CrmCallOutcome; durationMinutes?: number; body: string }
  | { mode: 'email'; to: string; subject: string; body: string; templateId?: string }
  | { mode: 'sms'; to: string; body: string };

export type ActivityComposerTemplate = { id: string; label: string; subject: string; body: string };

export type ActivityComposerMessages = {
  title: string;
  /** Accessible name of the mode switch. */
  mode: string;
  note: string;
  task: string;
  call: string;
  email: string;
  sms: string;
  body: string;
  noteBody: string;
  message: string;
  subject: string;
  dueAt: string;
  outcome: string;
  duration: string;
  to: string;
  template: string;
  noTemplate: string;
  saveNote: string;
  addTask: string;
  logCall: string;
  sendEmail: string;
  sendSms: string;
  clear: string;
  required: string;
  /** `{count}` characters, `{parts}` SMS parts. */
  smsCount: string;
  reached: string;
  no_answer: string;
  left_message: string;
  wrong_number: string;
  /** Under the e-mail body: no open or click tracking (RD-7). */
  emailHint: string;
  smsHint: string;
};

export const DEFAULT_ACTIVITY_COMPOSER_MESSAGES: ActivityComposerMessages = {
  title: 'New activity',
  mode: 'Activity type',
  note: 'Note',
  task: 'Task',
  call: 'Call',
  email: 'E-mail',
  sms: 'SMS',
  body: 'Notes',
  noteBody: 'Note',
  message: 'Message',
  subject: 'Subject',
  dueAt: 'Due',
  outcome: 'Outcome',
  duration: 'Duration (minutes)',
  to: 'To',
  template: 'Template',
  noTemplate: 'No template',
  saveNote: 'Save note',
  addTask: 'Add task',
  logCall: 'Log call',
  sendEmail: 'Send e-mail',
  sendSms: 'Send SMS',
  clear: 'Clear',
  required: 'Fill in this field.',
  smsCount: '{count} characters · {parts} SMS',
  reached: 'Reached',
  no_answer: 'No answer',
  left_message: 'Left a message',
  wrong_number: 'Wrong number',
  emailHint: 'Sent from your address and kept on the timeline. Opens and clicks are not tracked.',
  smsHint: 'Service messages only. Kept on the timeline.',
};

const MODE_ICON: Record<CrmComposerMode, IconDefinition> = {
  note: faNoteSticky, task: faListCheck, call: faPhone, email: faEnvelope, sms: faMessage,
};

const ALL_MODES: CrmComposerMode[] = ['note', 'task', 'call', 'email', 'sms'];
const OUTCOMES: CrmCallOutcome[] = ['reached', 'no_answer', 'left_message', 'wrong_number'];

const GSM_EXTRA = '£¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà€';

/** GSM-7 parts: 160 characters in one, 153 per part after that (a rough count; Unicode text is shorter per part). */
export function smsParts(text: string): number {
  if (text.length === 0) return 0;
  const unicode = [...text].some((ch) => ch.charCodeAt(0) > 127 && !GSM_EXTRA.includes(ch));
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  return text.length <= single ? 1 : Math.ceil(text.length / multi);
}

type Draft = {
  body: string;
  subject: string;
  dueAt: string;
  outcome: CrmCallOutcome;
  duration: string;
  to: string;
  templateId: string;
};

export type ActivityComposerProps = {
  /** Called on the mode's button (Save note, Send e-mail …); a rejected promise keeps the draft and shows the error. */
  onSubmit: (value: ActivityComposerValue) => void | Promise<void>;
  /** The modes offered, in order. Default all five. */
  modes?: CrmComposerMode[];
  /** A mode that cannot be used now, with the reason (SMS refused by the consent ledger, no SMTP). */
  disabledModes?: Partial<Record<CrmComposerMode, string>>;
  defaultMode?: CrmComposerMode;
  /** Prefilled recipients. */
  emailTo?: string;
  smsTo?: string;
  /** E-mail templates (merge fields already filled by the host). */
  templates?: ActivityComposerTemplate[];
  /** Hides the heading. */
  hideTitle?: boolean;
  messages?: Partial<ActivityComposerMessages>;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, 'children' | 'onSubmit'>;

/**
 * ActivityComposer — note, task, call log, e-mail or SMS from a record, a deal or a case. The kind is a segmented
 * control (never a tab row); each kind shows its own fields and one button that names the action. Nothing is saved
 * until that button is pressed: no autosave.
 */
export function ActivityComposer({
  onSubmit,
  modes = ALL_MODES,
  disabledModes = {},
  defaultMode,
  emailTo = '',
  smsTo = '',
  templates,
  hideTitle = false,
  messages,
  className,
  ...rest
}: ActivityComposerProps) {
  const m = { ...DEFAULT_ACTIVITY_COMPOSER_MESSAGES, ...messages };
  const uid = useId();
  const firstUsable = modes.find((x) => !disabledModes[x]) ?? modes[0];
  const [mode, setMode] = useState<CrmComposerMode>(defaultMode ?? firstUsable);
  const empty = (): Draft => ({ body: '', subject: '', dueAt: '', outcome: 'reached', duration: '', to: '', templateId: '' });
  const [draft, setDraft] = useState<Draft>(empty);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const to = draft.to || (mode === 'email' ? emailTo : mode === 'sms' ? smsTo : '');
  const blocked = disabledModes[mode];
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  function pickTemplate(id: string) {
    const t = templates?.find((x) => x.id === id);
    setDraft((d) => ({ ...d, templateId: id, subject: t ? t.subject : d.subject, body: t ? t.body : d.body }));
  }

  function build(): ActivityComposerValue | null {
    const need: (keyof Draft)[] =
      mode === 'note' ? ['body']
        : mode === 'task' ? ['subject', 'dueAt']
          : mode === 'call' ? ['subject']
            : mode === 'email' ? ['to', 'subject', 'body']
              : ['to', 'body'];
    const values: Record<keyof Draft, string> = { ...draft, to };
    const missing = Object.fromEntries(need.filter((k) => !values[k].trim()).map((k) => [k, m.required]));
    setErrors(missing);
    if (Object.keys(missing).length > 0) return null;
    const body = draft.body.trim();
    switch (mode) {
      case 'note': return { mode, body };
      case 'task': return { mode, subject: draft.subject.trim(), dueAt: draft.dueAt, body };
      case 'call': {
        const minutes = Number(draft.duration);
        return {
          mode, subject: draft.subject.trim(), outcome: draft.outcome, body,
          ...(draft.duration && Number.isFinite(minutes) ? { durationMinutes: minutes } : {}),
        };
      }
      case 'email': return { mode, to: to.trim(), subject: draft.subject.trim(), body, ...(draft.templateId ? { templateId: draft.templateId } : {}) };
      case 'sms': return { mode, to: to.trim(), body };
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (blocked || busy) return;
    const value = build();
    if (!value) return;
    setBusy(true);
    setSubmitError(null);
    try {
      await onSubmit(value);
      setDraft(empty());
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const submitLabel = { note: m.saveNote, task: m.addTask, call: m.logCall, email: m.sendEmail, sms: m.sendSms }[mode];
  const id = (name: string) => `${uid}-${name}`;

  return (
    <section aria-label={m.title} className={cn('crm-activity-composer rounded-xl border border-border bg-surface-raised p-4 space-y-4', className)} {...rest}>
      {!hideTitle && <h3 className="text-base font-semibold text-text-primary">{m.title}</h3>}
      <fieldset>
        <legend className="sr-only">{m.mode}</legend>
        <ButtonGroup
          size="sm"
          value={mode}
          onChange={(v) => { setMode(v as CrmComposerMode); setErrors({}); setSubmitError(null); }}
          items={modes.map((x) => ({
            value: x,
            label: (
              <span className="inline-flex items-center gap-1.5">
                <FontAwesomeIcon icon={MODE_ICON[x]} className="h-3.5 w-3.5" aria-hidden="true" />
                {m[x]}
              </span>
            ),
          }))}
        />
      </fieldset>

      {blocked && <AlertBanner variant="warning" message={blocked} />}

      <form onSubmit={submit} className="space-y-3" noValidate data-mode={mode}>
        {(mode === 'email' || mode === 'sms') && (
          <Input
            id={id('to')}
            label={m.to}
            required
            value={to}
            onChange={(e) => set('to', e.target.value)}
            error={errors.to}
            type={mode === 'email' ? 'email' : 'tel'}
            autoComplete="off"
            disabled={!!blocked}
          />
        )}
        {mode === 'email' && templates && templates.length > 0 && (
          <Select
            id={id('template')}
            label={m.template}
            value={draft.templateId}
            onChange={(e) => pickTemplate(e.target.value)}
            options={[{ value: '', label: m.noTemplate }, ...templates.map((t) => ({ value: t.id, label: t.label }))]}
          />
        )}
        {(mode === 'task' || mode === 'call' || mode === 'email') && (
          <Input
            id={id('subject')}
            label={m.subject}
            required
            value={draft.subject}
            onChange={(e) => set('subject', e.target.value)}
            error={errors.subject}
            disabled={!!blocked}
          />
        )}
        {mode === 'task' && (
          <Input
            id={id('due')}
            label={m.dueAt}
            type="datetime-local"
            required
            value={draft.dueAt}
            onChange={(e) => set('dueAt', e.target.value)}
            error={errors.dueAt}
          />
        )}
        {mode === 'call' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              id={id('outcome')}
              label={m.outcome}
              value={draft.outcome}
              onChange={(e) => set('outcome', e.target.value as CrmCallOutcome)}
              options={OUTCOMES.map((o) => ({ value: o, label: m[o] }))}
            />
            <Input
              id={id('duration')}
              label={m.duration}
              type="number"
              min={0}
              inputMode="numeric"
              value={draft.duration}
              onChange={(e) => set('duration', e.target.value)}
            />
          </div>
        )}
        <Textarea
          id={id('body')}
          label={mode === 'note' ? m.noteBody : mode === 'email' || mode === 'sms' ? m.message : m.body}
          required={mode === 'note' || mode === 'email' || mode === 'sms'}
          rows={mode === 'sms' ? 3 : 4}
          value={draft.body}
          onChange={(e) => set('body', e.target.value)}
          error={errors.body}
          hint={
            mode === 'sms'
              ? fillCrmText(m.smsCount, { count: draft.body.length, parts: smsParts(draft.body) })
              : mode === 'email' ? m.emailHint : undefined
          }
          disabled={!!blocked}
        />
        {mode === 'sms' && !blocked && <p className="text-xs text-text-secondary">{m.smsHint}</p>}

        {submitError && <AlertBanner variant="error" message={submitError} />}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => { setDraft(empty()); setErrors({}); setSubmitError(null); }} disabled={busy}>
            {m.clear}
          </Button>
          <Button
            type="submit"
            size="sm"
            loading={busy}
            disabled={!!blocked || busy}
            iconLeft={<FontAwesomeIcon icon={MODE_ICON[mode]} className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            {submitLabel}
          </Button>
        </div>
      </form>
    </section>
  );
}
