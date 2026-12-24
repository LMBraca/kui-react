'use client';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { cn } from '@/libs/utils/cn';
import { Badge } from '@/modules/ui/Badge';
import { Button } from '@/modules/ui/Button';
import { ConfirmDialog } from '@/modules/ui/ConfirmDialog';
import { Input } from '@/modules/ui/Input';
import { Select } from '@/modules/ui/Select';
import { Toggle } from '@/modules/ui/Toggle';
import { fill } from '../format';
import type { DeviceSettings, DeviceSettingsSchema } from '../types/settings';
import type { SettingsMessages, SettingsMessagesInput } from './messages';
import { isSettingsApiError, type DeviceSettingsAdapter } from './settings-adapter';
import { errorText } from './SectionEditorDrawer';
import { prepareForEdit, prepareForSave } from './settings-schema';
import { useSettingsText } from './SettingsText';
import {
  searchWriteTargets, sectionWithValue, writeTargetsOf, writeValueIssues, writeValueOf, type WriteBlock, type WriteTarget,
} from './write-value-model';

/**
 * WriteValueForm — "Write a value" (NB phase 88, owner 2026-12-14; protocol 15 §7, D88-7, D88-33): one value of a device that manages
 * itself over mgmt/1, picked from its own profile (`DeviceSettingsAdapter.schema`, the manifest 2's sections and points) and written through
 * the two paths that already exist, never around them (`write-value-model.ts`):
 *
 *  - a point (`remote: true`) through `adapter.writePoints` (the point writer's checks, one `setValue { values }`, a request in the
 *    device's command history);
 *  - a setting as a desired change of its section through `adapter.write`, exactly as the Settings tab saves it: a dry run first, the
 *    section's rev (`If-Match`), the typed confirmation when the host says the change needs one; a connectivity section is the device's
 *    own trial. "Open in Settings" (`settingsHref`) leads to the whole section.
 *
 * The keys are searched by key, name or section; each shows its current value when known (a setting's reported value, a point's reading
 * through `readPoints`, the device's status). Secrets and values only the device sets are not offered (a secret is set on the Settings tab);
 * a key the viewer may not write is listed, disabled, with the reason (`viewer.classes`, the section policy, the support window). The host
 * judges every write again.
 */
export interface WriteValueFormProps {
  deviceId: string;
  adapter: DeviceSettingsAdapter;
  /** The device's points as it reports them now (its `getStatus`): offered as "Read current values". */
  readPoints?: (signal?: AbortSignal) => Promise<Record<string, unknown>>;
  /** Where a section opens on the Settings tab (the "Open in Settings" link); absent: no link. */
  settingsHref?: (section: string) => string | undefined;
  /** After a value went out (the host may read its command history again). */
  onWritten?: (w: { kind: WriteTarget['kind']; key: string; rpcId?: string }) => void;
  messages?: SettingsMessagesInput;
  locale?: string;
  className?: string;
}

type Loaded = { schema: DeviceSettingsSchema; settings: DeviceSettings | null };
type Notice = { tone: 'success' | 'error' | 'info'; text: string; lines?: string[] };
type Pending = { target: WriteTarget; value: unknown; values?: Record<string, unknown>; rev?: number };

const showValue = (v: unknown, m: SettingsMessages): string => {
  if (v === undefined || v === null) return m.common.none;
  if (typeof v === 'boolean') return v ? m.write.on : m.write.off;
  return typeof v === 'string' ? v : JSON.stringify(v);
};

export const blockText = (m: SettingsMessages, b: WriteBlock): string =>
  b === 'class' ? m.write.blockedClass : b === 'section_denied' ? m.write.blockedSection : b === 'not_writable' ? m.write.blockedNotWritable : m.write.blockedPoints;

function hintOf(t: WriteTarget, m: SettingsMessages): string | undefined {
  const parts: string[] = [];
  if (t.widget === 'number') {
    if (t.minimum !== undefined && t.maximum !== undefined) parts.push(fill(m.write.range, { min: t.minimum, max: t.maximum }));
    else if (t.minimum !== undefined) parts.push(fill(m.write.min, { min: t.minimum }));
    else if (t.maximum !== undefined) parts.push(fill(m.write.max, { max: t.maximum }));
  }
  if (t.widget === 'text' && t.maxLength !== undefined) parts.push(fill(m.write.maxLength, { n: t.maxLength }));
  if (t.unit) parts.push(t.unit);
  return parts.length ? parts.join(' · ') : undefined;
}

/** A refusal's issues (`invalid_values`) as lines naming the value. */
function issueLines(m: SettingsMessages, e: unknown, t: WriteTarget): string[] {
  if (!isSettingsApiError(e) || !Array.isArray(e.details.issues)) return [];
  return (e.details.issues as Array<{ code?: string; limit?: number | string; key?: string }>).map((i) => {
    const code = i.code === 'unknown_point' ? 'unknown' : i.code ?? 'other';
    const tpl = (m.issues as Record<string, string>)[code] ?? m.issues.other;
    return fill(tpl, { field: t.label, limit: i.limit ?? '', code: i.code ?? '' });
  });
}

export function WriteValueForm({ deviceId, adapter, readPoints, settingsHref, onWritten, messages, locale, className }: WriteValueFormProps) {
  const { m, locale: lang } = useSettingsText(messages, locale);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [points, setPoints] = useState<Record<string, unknown> | null>(null);
  const [reading, setReading] = useState(false);
  const [query, setQuery] = useState('');
  const [key, setKey] = useState<string | null>(null);
  const [raw, setRaw] = useState<unknown>('');
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const load = useCallback((signal?: AbortSignal) => Promise.all([
    adapter.schema(deviceId, signal),
    adapter.read(deviceId, signal).catch(() => null),
  ]).then(([schema, settings]) => { if (!signal?.aborted) { setLoaded({ schema, settings }); setLoadError(null); } }), [adapter, deviceId]);

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal).catch((e) => { if (!ctrl.signal.aborted) setLoadError(errorText(m, e)); });
    return () => ctrl.abort();
    // the texts' language does not read the device again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, attempt]);

  const targets = useMemo(
    () => (loaded ? writeTargetsOf(loaded.schema, loaded.settings, { locale: lang, canWritePoints: !!adapter.writePoints, points }) : []),
    [loaded, lang, adapter.writePoints, points],
  );
  const shown = useMemo(() => searchWriteTargets(targets, query), [targets, query]);
  const target = targets.find((t) => t.key === key) ?? null;

  function pick(t: WriteTarget) {
    setKey(t.key);
    setRaw(t.widget === 'switch' ? t.current === true : t.current === undefined || t.current === null ? '' : String(t.current));
    setFieldError(undefined);
    setNotice(null);
  }

  async function readCurrent() {
    if (!readPoints) return;
    setReading(true);
    try {
      setPoints(await readPoints());
    } catch {
      setNotice({ tone: 'error', text: m.write.readPointsFailed });
    } finally {
      setReading(false);
    }
  }

  const failed = (e: unknown, t: WriteTarget) => setNotice({ tone: 'error', text: errorText(m, e), lines: issueLines(m, e, t) });

  async function writePoint(t: WriteTarget, value: unknown, confirm: boolean) {
    const r = await adapter.writePoints!(deviceId, { values: { [t.key]: value }, ...(confirm ? { confirm: true } : {}) });
    setNotice({ tone: 'success', text: m.write.writtenPoint });
    onWritten?.({ kind: 'point', key: t.key, rpcId: r.rpcId });
  }

  async function writeSetting(t: WriteTarget, values: Record<string, unknown>, rev: number, confirm: boolean) {
    const r = await adapter.write(deviceId, t.section!, { values, ifMatch: rev, ...(confirm ? { confirm: true } : {}) });
    setNotice({ tone: 'success', text: 'unchanged' in r && r.unchanged ? m.write.unchanged : m.write.writtenSetting });
    onWritten?.({ kind: 'setting', key: t.key });
    // the section's next rev: read the settings again
    load().catch(() => undefined);
  }

  async function submit() {
    if (!target || target.blocked || busy || !loaded) return;
    const value = writeValueOf(target, raw);
    const issues = writeValueIssues(target, value);
    if (issues.length) {
      const i = issues[0]!;
      setFieldError(fill((m.issues as Record<string, string>)[i.code] ?? m.issues.other, { field: target.label, limit: i.limit ?? '', code: i.code }));
      return;
    }
    setFieldError(undefined);
    setNotice(null);
    setBusy(true);
    try {
      if (target.kind === 'point') {
        if (target.class === 'dangerous') setPending({ target, value });
        else await writePoint(target, value, false);
        return;
      }
      const section = loaded.settings?.sections.find((s) => s.section === target.section);
      const manifest = loaded.schema.sections[target.section!];
      if (!manifest) { setNotice({ tone: 'error', text: m.errors.section_unknown }); return; }
      const doc = sectionWithValue(prepareForEdit(manifest.schema, section?.desired ?? section?.reported), target.path!, value);
      const prepared = prepareForSave(manifest.schema, doc);
      const rev = section?.desiredRev ?? 0;
      // the Settings tab's save: a dry run first, then the write; a change the host says needs a confirmation asks for it
      const dry = await adapter.write(deviceId, target.section!, { values: prepared.values, ifMatch: rev, dryRun: true });
      if ('dryRun' in dry) {
        if (dry.needsConfirm || target.class === 'dangerous') setPending({ target, value, values: prepared.values, rev });
        else await writeSetting(target, prepared.values, rev, false);
      } else if (dry.unchanged) setNotice({ tone: 'info', text: m.write.unchanged });
    } catch (e) {
      failed(e, target);
    } finally {
      setBusy(false);
    }
  }

  async function confirmPending() {
    if (!pending) return;
    setBusy(true);
    try {
      if (pending.target.kind === 'point') await writePoint(pending.target, pending.value, true);
      else await writeSetting(pending.target, pending.values!, pending.rev!, true);
      setPending(null);
    } catch (e) {
      setPending(null);
      failed(e, pending.target);
    } finally {
      setBusy(false);
    }
  }

  if (loadError && !loaded) {
    return (
      <div role="alert" className={cn('flex flex-wrap items-center justify-between gap-2 text-sm text-error', className)}>
        <span>{loadError}</span>
        <Button variant="outline" size="sm" onClick={() => { setLoadError(null); setAttempt((n) => n + 1); }}>{m.common.retry}</Button>
      </div>
    );
  }
  if (!loaded) return <p className={cn('text-sm text-text-secondary', className)}>{m.common.loading}</p>;

  const pointRows = shown.filter((t) => t.kind === 'point');
  const settingRows = shown.filter((t) => t.kind === 'setting');
  const hasPoints = targets.some((t) => t.kind === 'point');
  const href = target?.kind === 'setting' ? settingsHref?.(target.section!) : undefined;
  const trialSeconds = target?.trial ? (loaded.schema.sections[target.section!]?.schema['x-roltek']?.confirmS ?? 120) : 0;

  const row = (t: WriteTarget) => (
    <li key={t.key}>
      <button type="button" onClick={() => pick(t)} aria-pressed={t.key === key} disabled={!!t.blocked}
        title={t.blocked ? blockText(m, t.blocked) : undefined}
        className={cn(
          'flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-start text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus',
          t.key === key ? 'bg-primary-subtle text-text-primary' : 'hover:bg-surface-overlay',
          t.blocked && 'cursor-not-allowed opacity-60',
        )}>
        <span className="min-w-0">
          <span className="block truncate font-medium text-text-primary">{t.label}</span>
          <span className="block truncate font-mono text-xs text-text-secondary">{t.key}</span>
          {t.blocked && <span className="block text-xs text-text-secondary">{blockText(m, t.blocked)}</span>}
        </span>
        {t.current !== undefined && <span className="shrink-0 font-mono text-xs text-text-secondary">{showValue(t.current, m)}{t.unit ? ` ${t.unit}` : ''}</span>}
      </button>
    </li>
  );

  return (
    <div className={cn('space-y-4', className)} data-testid="write-value-form">
      <p className="text-sm text-text-secondary">{m.write.intro}</p>
      {targets.length === 0 ? (
        <p role="note" className="text-sm text-text-secondary">{loaded.settings && !loaded.settings.supported && !hasPoints ? m.write.unsupported : m.write.none}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1">
              <Input id="write-value-search" label={m.write.search} placeholder={m.write.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            {readPoints && hasPoints && (
              <Button variant="outline" size="sm" loading={reading} disabled={reading} onClick={() => void readCurrent()}>
                {reading ? m.write.readingPoints : m.write.readPoints}
              </Button>
            )}
          </div>
          <div className="max-h-64 overflow-y-auto rounded-lg border border-border p-1">
            {shown.length === 0 && <p className="px-3 py-2 text-sm text-text-secondary">{m.write.noMatch}</p>}
            {pointRows.length > 0 && (
              <section aria-label={m.write.points}>
                <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">{m.write.points}</p>
                <ul>{pointRows.map(row)}</ul>
              </section>
            )}
            {settingRows.length > 0 && (
              <section aria-label={m.write.settings}>
                <p className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-text-secondary">{m.write.settings}</p>
                <ul>
                  {settingRows.map((t, i) => (
                    <Fragment key={t.key}>
                      {(i === 0 || settingRows[i - 1]!.section !== t.section) && (
                        <li role="presentation" className="px-3 pt-1 text-xs text-text-secondary">{t.sectionTitle}</li>
                      )}
                      {row(t)}
                    </Fragment>
                  ))}
                </ul>
              </section>
            )}
          </div>
          {!target ? (
            <p className="text-sm text-text-secondary">{m.write.choose}</p>
          ) : (
            <form className="space-y-3" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-text-primary">{target.label}</span>
                <span className="font-mono text-xs text-text-secondary">{target.key}</span>
                <Badge size="sm" variant={target.kind === 'point' ? 'info' : 'neutral'}>{target.kind === 'point' ? m.write.kindPoint : m.write.kindSetting}</Badge>
              </div>
              <p className="text-xs text-text-secondary">
                {target.current !== undefined ? fill(m.write.current, { value: `${showValue(target.current, m)}${target.unit ? ` ${target.unit}` : ''}` }) : m.write.currentUnknown}
              </p>
              {target.widget === 'switch' ? (
                <Toggle id="write-value-value" label={m.write.value} checked={raw === true} onChange={(v) => { setRaw(v); setFieldError(undefined); }} />
              ) : target.widget === 'select' ? (
                <Select id="write-value-value" label={m.write.value} value={String(raw ?? '')} error={fieldError}
                  options={[{ value: '', label: m.write.choose }, ...(target.enum ?? []).map((e) => ({ value: String(e), label: String(e) }))]}
                  onChange={(e) => { setRaw(e.target.value); setFieldError(undefined); }} />
              ) : (
                <Input id="write-value-value" label={m.write.value} value={String(raw ?? '')} error={fieldError} hint={hintOf(target, m)}
                  type={target.widget === 'number' ? 'number' : 'text'} inputMode={target.widget === 'number' ? 'decimal' : undefined}
                  min={target.minimum} max={target.maximum} step={target.widget === 'number' ? (target.step ?? 'any') : undefined}
                  maxLength={target.maxLength} pattern={target.pattern}
                  onChange={(e) => { setRaw(e.target.value); setFieldError(undefined); }} />
              )}
              {target.widget === 'switch' && fieldError && <p role="alert" className="text-xs text-error">{fieldError}</p>}
              {target.trial && <p role="note" className="text-xs text-warning-fg">{fill(m.write.trialNote, { seconds: trialSeconds })}</p>}
              {notice && (
                <div role={notice.tone === 'error' ? 'alert' : 'status'} className={cn('text-sm', notice.tone === 'error' ? 'text-error' : notice.tone === 'success' ? 'text-success-fg' : 'text-text-secondary')}>
                  <p>{notice.text}</p>
                  {notice.lines && notice.lines.length > 0 && <ul className="mt-1 list-disc ps-5 text-xs">{notice.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-end gap-2">
                {href && <a href={href} className="text-sm text-primary underline-offset-2 hover:underline">{m.write.openInSettings}</a>}
                <Button type="submit" variant="primary" size="sm" loading={busy && !pending} disabled={busy || !!target.blocked}>
                  {busy ? m.write.writing : m.write.write}
                </Button>
              </div>
            </form>
          )}
        </>
      )}
      <ConfirmDialog
        open={!!pending}
        title={pending ? fill(m.write.confirmTitle, { key: pending.target.label }) : ''}
        message={m.write.confirmDangerous}
        tone="danger"
        phrase={pending ? pending.target.key : undefined}
        phraseLabel={pending ? fill(m.write.confirmPhrase, { phrase: pending.target.key }) : undefined}
        confirmLabel={m.write.confirm}
        cancelLabel={m.common.cancel}
        closeLabel={m.common.close}
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={() => void confirmPending()}
      />
    </div>
  );
}
