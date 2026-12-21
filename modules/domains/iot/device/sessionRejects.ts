import { fill } from '../format';
import type { IotMessages } from '../messages';
import type { DeviceRecord } from '../types/device';

/** A drop reason in words (`dropReason`); an unknown one is shown as it is. */
export function dropReasonText(m: IotMessages, reason: string): string {
  return (m.dropReason as Record<string, string>)[reason] ?? reason;
}

/**
 * The Overview's "Dropped for other reasons since connect" value: "4 · Payload not readable 3, Topic not allowed 1" (the reasons as the
 * host lists them, most first), "0", or a dash without a live session.
 */
export function sessionRejectsText(m: IotMessages, rejects: DeviceRecord['sessionRejects']): string {
  if (!rejects) return '—';
  if (!rejects.count || !rejects.reasons.length) return String(rejects.count);
  const reasons = rejects.reasons.map((r) => fill(m.device.sessionRejectsReason, { reason: dropReasonText(m, r.reason), n: r.count })).join(', ');
  return fill(m.device.sessionRejectsLine, { n: rejects.count, reasons });
}
