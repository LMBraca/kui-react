/*
 * A unit behind a site Edge (next-boilerplate phase 88, owner decisions D88-33/D88-34): a unit either connects directly to the platform
 * or dials a site Edge on the local network, which carries its session over `v1/gw/*`. Moving a unit onto an Edge (attach) or back to
 * direct (detach) is a trial change: the unit is sent its new endpoint, restarts its network and must come back the new way before the
 * confirm window ends, or it returns to the way it connected before by itself.
 */

/** How a unit reaches the platform now. */
export type EdgeLink =
  | { via: 'direct' }
  | { via: 'edge'; edgeId: string; edgeName: string; /** The Edge itself is offline (and with it the unit). */ edgeOnline?: boolean };

/** An Edge a unit can be attached to, as the attach dialog lists it. */
export interface EdgeSummary {
  id: string;
  name: string;
  /** The Edge stands on the unit's own site. Same-site Edges are listed first. */
  sameSite: boolean;
  siteName?: string;
  /** The name the Edge answers to on its local network: the dialog prefills "Address the unit dials" with it. */
  localName?: string;
  /** The port the Edge listens on for units, when not 8883. */
  port?: number;
  /** Units attached to it now. */
  units: number;
  online: boolean;
}

export type EdgeMoveDirection = 'attach' | 'detach';
/** `moving` while the confirm window runs; `attached` / `detached` once the unit came back the new way; `reverted` when it did not. */
export type EdgeMoveState = 'moving' | 'attached' | 'detached' | 'reverted';

/** One move of a unit onto an Edge or back to direct. Times are epoch milliseconds. */
export interface EdgeMove {
  direction: EdgeMoveDirection;
  state: EdgeMoveState;
  /** The Edge the unit moves onto (attach) or away from (detach). */
  edgeId: string;
  edgeName: string;
  /** The address and port the unit was told to dial (attach). */
  host?: string;
  port?: number;
  startedAt: number;
  /** When the unit returns to the way it connected before if it has not come back the new way. */
  deadline: number;
  /** Attach: the Edge was told to accept this unit's serial. */
  edgeAccepted?: boolean;
  /** The new endpoint reached the unit. */
  endpointSent?: boolean;
  /** When it ended (attached, detached or reverted). */
  endedAt?: number;
}

/** What the platform knows about a unit's link and its last move. */
export interface EdgeUnitState {
  link: EdgeLink;
  /** The move running now, or the last one that ended (until the host drops it). */
  move: EdgeMove | null;
}

export interface EdgeAttachInput {
  edgeId: string;
  host: string;
  port: number;
}

/** A unit row of an Edge page's Units tab. */
export type EdgeUnitRowState = 'connected' | 'moving' | 'accepted';
export interface EdgeUnitRow {
  unitId: string;
  name: string;
  serial: string;
  state: EdgeUnitRowState;
  /** `moving`: when the confirm window ends. */
  deadline?: number;
  attachedAt?: number | string | Date | null;
}

export const EDGE_DEFAULT_PORT = 8883;
/** The confirm window when the host does not say: 5 minutes. */
export const EDGE_CONFIRM_WINDOW_S = 300;

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i;

/** A host name (RFC 1123), an IPv4 or an IPv6 address the unit can dial. An all-numeric name must be a valid IPv4 address. */
export function isValidHost(raw: string): boolean {
  const h = raw.trim();
  if (!h || h.length > 253) return false;
  if (h.includes(':')) return isIpv6(h.replace(/^\[|\]$/g, ''));
  const labels = h.split('.');
  if (labels.every((l) => /^\d+$/.test(l))) return IPV4.test(h);
  return labels.every((l) => LABEL.test(l));
}

function isIpv6(h: string): boolean {
  if (!/^[0-9a-f:.]+$/i.test(h) || !h.includes(':')) return false;
  try {
    return new URL(`http://[${h}]/`).hostname.length > 2;
  } catch {
    return false;
  }
}

/** A port as typed: a whole number 1–65535, else null. */
export function parsePort(raw: string): number | null {
  const t = raw.trim();
  if (!/^\d{1,5}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 65535 ? n : null;
}

/** Same-site Edges first, then by name. */
export function sortEdges(edges: readonly EdgeSummary[], locale?: string): EdgeSummary[] {
  return [...edges].sort((a, b) => (a.sameSite === b.sameSite ? a.name.localeCompare(b.name, locale) : a.sameSite ? -1 : 1));
}

/** Seconds as `m:ss` (`4:07`); never negative. */
export function minutesSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The move has ended (the unit came back the new way, or went back). */
export function isMoveEnded(move: EdgeMove | null | undefined): boolean {
  return !!move && move.state !== 'moving';
}
