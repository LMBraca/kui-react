/*
 * A unit behind a site endpoint (next-boilerplate phase 88, owner decisions D88-33/D88-34, D88-40 … D88-43): a unit either connects
 * directly to the platform or dials a site endpoint on the local network, which carries its session over `v1/gw/*`. A site endpoint is
 * an Edge (any host) or a router that announces `edge` (phase 76 D76-1: one kind of site endpoint, same contract). The names keep the
 * word "Edge" (`EdgeSummary`, `EdgeLink`, …) for the hosts written before routers joined; `SiteEndpoint*` aliases name the same types. Moving a unit onto an Edge (attach) or back to
 * direct (detach) is a trial change: the unit is sent its new endpoint, restarts its network and must come back the new way before the
 * confirm window ends, or it returns to the way it connected before by itself.
 */

/** What a site endpoint is, when the host knows: an Edge (any host) or a router that announces `edge`. */
export type SiteEndpointKind = 'edge' | 'router';

/** How a unit reaches the platform now. */
export type EdgeLink =
  | { via: 'direct' }
  | {
      via: 'edge'; edgeId: string; edgeName: string;
      /** The site endpoint itself is offline (and with it the unit). */ edgeOnline?: boolean;
      /** What the endpoint is, when known. */ edgeKind?: SiteEndpointKind;
    };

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
  /** An Edge or a router, when the host knows; the option shows it as a badge. */
  kind?: SiteEndpointKind;
  /** The unit was last seen on the same network as this endpoint (the host's evidence, e.g. the same public address). */
  sameNetwork?: boolean;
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

/* ── An endpoint's Site tab (MQ11.2): what is managed through it ───────────────────────────────────────────────────────────────── */

/** `unit`: a mgmt/1 unit attached to the endpoint (D88-40). `field`: a field device behind it, managed by the endpoint for it (D88-41). */
export type SiteChildKind = 'unit' | 'field';
/**
 * Where a child's settings stand: `managed` (its own manifest, set from the platform), `via_endpoint` (the endpoint's manifest for it,
 * every write through the endpoint's gate), `awaiting` (a trial runs until `deadline`, epoch ms), `none` (no settings from the platform).
 */
export type SiteChildSettings =
  | { state: 'managed' }
  | { state: 'via_endpoint' }
  | { state: 'awaiting'; deadline: number }
  | { state: 'none' };
/** `wave`: takes firmware waves; `no_updater`: a field device whose endpoint has no updater for its model; `none`: nothing to say. */
export type SiteChildFirmware = 'wave' | 'no_updater' | 'none';
/** `open`: its own page opens remotely; `not_registered`: no page registered for it; `none`: not known or not applicable. */
export type SiteChildOwnPage = 'open' | 'not_registered' | 'none';
export type SiteChildStatus = 'online' | 'offline' | 'moving';

export interface SiteChildRow {
  deviceId: string;
  name: string;
  serial?: string | null;
  /** The second line under the name: model and firmware, protocol and address, … */
  detail?: string | null;
  kind: SiteChildKind;
  /** How it is connected, in the host's words (`Wi-Fi · LAN`, `RS-485`). */
  connection?: string | null;
  settings: SiteChildSettings;
  firmware: SiteChildFirmware;
  ownPage: SiteChildOwnPage;
  status: SiteChildStatus;
  /** When it last sent data (an offline field device shows "Last data 18 min ago"). */
  lastSeenAt?: number | string | Date | null;
}

/** The Site tab's summary cards. `local` absent: the endpoint has not reported its local listener. */
export interface SiteEndpointOverview {
  units: number;
  fieldDevices: number;
  local?: { state: 'open' | 'closed'; address?: string; certDaysLeft?: number } | null;
}

/* ── An agent child's page (MQ11.2): the "managed by its router" mark and its side cards ─────────────────────────────────────── */

/** The endpoint that manages a field device for it (D88-41). */
export interface SiteChildAgent {
  endpointId: string;
  endpointName: string;
  endpointKind?: SiteEndpointKind;
}

/** A settings change on trial: what changed and until when the endpoint waits for its confirmation. */
export interface SiteSettingsTrial {
  /** What changed, in words ("Target pressure 4.0 → 4.2 bar"). */
  summary?: string;
  deadline: number;
}

/** A line of the Recent changes card. */
export interface SiteChildChange {
  id: string;
  label: string;
  at?: number | string | Date | null;
  /** `trial`: still on trial; `applied`; `local`: changed on the endpoint's own page. */
  state: 'trial' | 'applied' | 'local' | 'reverted';
}

/** Aliases: the same types under the site endpoint name. */
export type SiteEndpointSummary = EdgeSummary;
export type SiteEndpointLink = EdgeLink;
export type SiteEndpointMove = EdgeMove;
export type SiteEndpointUnitState = EdgeUnitState;
export type SiteEndpointAttachInput = EdgeAttachInput;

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

/** Endpoints seen on the unit's network first, then same-site ones, then by name. */
export function sortEdges(edges: readonly EdgeSummary[], locale?: string): EdgeSummary[] {
  const rank = (e: EdgeSummary) => (e.sameNetwork ? 0 : e.sameSite ? 1 : 2);
  return [...edges].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, locale));
}
export const sortSiteEndpoints = sortEdges;

/** Seconds as `m:ss` (`4:07`); never negative. */
export function minutesSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The move has ended (the unit came back the new way, or went back). */
export function isMoveEnded(move: EdgeMove | null | undefined): boolean {
  return !!move && move.state !== 'moving';
}
