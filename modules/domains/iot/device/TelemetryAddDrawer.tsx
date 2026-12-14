'use client';
import { useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Button } from '@/modules/ui/Button';
import { Drawer } from '@/modules/ui/Drawer';
import { Input } from '@/modules/ui/Input';
import { Select } from '@/modules/ui/Select';
import { IotApiError, type IotTelemetryApi, type ManualTelemetryReading, type ManualTelemetryResult } from '../api/adapter';
import { useIotNotify, useIotText } from '../api/IotAdapterProvider';
import { fill } from '../format';
import { fromLocalInput } from './TelemetryDataDrawers';

/**
 * TelemetryAddDrawer — the Telemetry tab's "Add reading" (NB 2026-12-14: a value the device cannot send, such as its position `lat` /
 * `lng` for a board's map card): rows of key, type (number or text) and value, and an optional time (empty: now), stored as ONE reading
 * through the adapter's `telemetry.write`. Nothing is sent before Save; every row is checked here first against the host's key and value
 * rules (`telemetryKeyProblem`, the number and the text limits), a key twice in one reading and a time in the future are refused in the
 * drawer. The host's own refusal names its rule (`details.reason`): a time older than the plan keeps readings and the plan's key limit
 * have their own words, anything else the generic failure; the drawer stays open with the draft. Saving the same reading twice changes
 * nothing (the host says so: `duplicate`). The drawer cannot close while its request runs; closing it drops the draft.
 */

/** The most keys one reading holds (NB's manual-reading cap). */
export const ADD_MAX_KEYS = 50;
/** The longest text value (the host's value rule). */
export const ADD_MAX_TEXT = 1024;
/** A key the host's attribute and device rules keep (NB iot_telemetry: `_`, `fw_`, `current_fw_`, `cfg.`, and the raw body `raw`). */
const RESERVED_PREFIXES = ['_', 'fw_', 'current_fw_', 'cfg.'];
const KEY = /^[A-Za-z0-9_.-]{1,64}$/;
/** The host's tolerance for a clock ahead of it (the device protocol's 10 minutes). */
const FUTURE_SLACK_MS = 10 * 60_000;

/** Why a key cannot be entered by hand, as a message key of `m.telemetry`, or null when it can. */
export function telemetryKeyProblem(key: string): 'addKeyBad' | 'addKeyReserved' | null {
  if (!KEY.test(key)) return 'addKeyBad';
  if (RESERVED_PREFIXES.some((p) => key.startsWith(p)) || key === 'raw' || key.endsWith('.raw')) return 'addKeyReserved';
  return null;
}

type DraftRow = { id: number; key: string; type: 'number' | 'text'; value: string };
/** A new empty row after `rows` (ids only tell rows apart while the drawer is open). */
const blankAfter = (rows: readonly DraftRow[]): DraftRow => ({ id: rows.reduce((n, r) => Math.max(n, r.id), 0) + 1, key: '', type: 'number', value: '' });

export type TelemetryAddDrawerProps = {
  open: boolean;
  deviceId: string;
  api: Pick<IotTelemetryApi, 'write'>;
  onClose: () => void;
  /** After a save: what the host stored (the view reads the table again). */
  onWritten?: (result: ManualTelemetryResult) => void;
  /** "Now" for the time check (tests). */
  now?: number;
};

export function TelemetryAddDrawer({ open, deviceId, api, onClose, onWritten, now }: TelemetryAddDrawerProps) {
  const { m } = useIotText();
  const t = m.telemetry;
  const notify = useIotNotify();
  const [rows, setRows] = useState<DraftRow[]>(() => [blankAfter([])]);
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const submitting = useRef(false);

  // every opening starts afresh (state adjusted while rendering, not in an effect)
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setRows([blankAfter([])]); setTime(''); setError(null); setFieldErrors({});
    }
  }

  function close() {
    if (!busy) onClose();
  }
  const change = (id: number, patch: Partial<DraftRow>) => setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  /** The reading the rows say, or the field errors that stop it. */
  function check(): { errors: Record<string, string>; reading: ManualTelemetryReading } {
    const errs: Record<string, string> = {};
    const values: Record<string, number | string> = {};
    for (const r of rows) {
      const key = r.key.trim();
      const bad = telemetryKeyProblem(key);
      if (bad) errs[`${r.id}.key`] = t[bad];
      else if (key in values) errs[`${r.id}.key`] = t.addKeyTwice;
      if (r.type === 'number') {
        const n = r.value.trim() === '' ? NaN : Number(r.value.trim().replace(',', '.'));
        if (r.value.trim() === '') errs[`${r.id}.value`] = t.addValueMissing;
        else if (!Number.isFinite(n)) errs[`${r.id}.value`] = t.addValueNotNumber;
        else if (!bad) values[key] = n;
      } else if (r.value === '') errs[`${r.id}.value`] = t.addValueMissing;
      else if ([...r.value].length > ADD_MAX_TEXT) errs[`${r.id}.value`] = t.addValueTooLong;
      else if (!bad) values[key] = r.value;
    }
    let ts: number | undefined;
    if (time !== '') {
      ts = fromLocalInput(time);
      if (!Number.isFinite(ts)) errs.time = t.addTimeBad;
      else if (ts > (now ?? Date.now()) + FUTURE_SLACK_MS) errs.time = t.addTimeFuture;
    }
    return { errors: errs, reading: { values, ...(ts !== undefined ? { ts } : {}) } };
  }

  async function submit() {
    if (!api.write || busy || submitting.current) return;
    const { errors, reading } = check();
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await api.write(deviceId, reading);
      notify({ tone: result.duplicate ? 'info' : 'success', message: result.duplicate ? t.addDuplicate : fill(t.addDone, { count: result.keys.length }) });
      setBusy(false);
      onWritten?.(result);
      onClose();
    } catch (e) {
      const reason = e instanceof IotApiError ? e.details?.reason : undefined;
      setError(reason === 'too_old' ? t.addTooOld : reason === 'key_limit' ? t.addKeyLimit : t.addError);
      setBusy(false);
    } finally {
      submitting.current = false;
    }
  }

  return (
    <Drawer open={open} onClose={close} title={t.addTitle} closeLabel={m.common.close}>
      <form noValidate className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        <p className="text-sm text-text-secondary">{t.addHint}</p>
        {rows.map((r, i) => (
          <div key={r.id} className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_minmax(0,1fr)_auto]">
            <Input id={`telemetry-add-${r.id}-key`} label={t.key} maxLength={64} spellCheck={false} autoComplete="off" value={r.key}
              error={fieldErrors[`${r.id}.key`]} onChange={(e) => change(r.id, { key: e.target.value })} />
            <Select id={`telemetry-add-${r.id}-type`} label={t.type} value={r.type}
              onChange={(e) => change(r.id, { type: e.target.value as DraftRow['type'] })}
              options={[{ value: 'number', label: t.typeNumber }, { value: 'text', label: t.typeText }]} />
            <Input id={`telemetry-add-${r.id}-value`} label={t.value} inputMode={r.type === 'number' ? 'decimal' : undefined} autoComplete="off"
              value={r.value} error={fieldErrors[`${r.id}.value`]} onChange={(e) => change(r.id, { value: e.target.value })} />
            <Button variant="ghost" size="sm" iconOnly className="sm:mt-6" aria-label={fill(t.removeRow, { n: i + 1 })} disabled={rows.length === 1 || busy}
              onClick={() => setRows((prev) => prev.filter((x) => x.id !== r.id))}>
              <FontAwesomeIcon icon={faXmark} className="h-3 w-3" aria-hidden="true" />
            </Button>
          </div>
        ))}
        <Button variant="outline" size="sm" disabled={rows.length >= ADD_MAX_KEYS || busy} onClick={() => setRows((prev) => [...prev, blankAfter(prev)])}
          iconLeft={<FontAwesomeIcon icon={faPlus} className="h-3 w-3" aria-hidden="true" />}>
          {t.addRow}
        </Button>
        <Input id="telemetry-add-time" type="datetime-local" label={t.addTime} hint={t.addTimeHint} value={time} error={fieldErrors.time}
          onChange={(e) => setTime(e.target.value)} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" size="sm" onClick={close} disabled={busy}>{m.common.cancel}</Button>
          <Button type="submit" variant="primary" size="sm" loading={busy} disabled={busy}>{t.addSubmit}</Button>
        </div>
      </form>
    </Drawer>
  );
}
