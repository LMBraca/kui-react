import { EdgeApiError, type EdgeAdapter } from './edge-adapter';
import { EDGE_CONFIRM_WINDOW_S, type EdgeLink, type EdgeMove, type EdgeSummary, type EdgeUnitRow } from './types';

export const DEMO_EDGES: EdgeSummary[] = [
  { id: 'edge-2', name: 'Pump hall Edge', sameSite: false, siteName: 'Riverside pumping station', localName: 'edge-pumps.local', units: 1, online: false },
  { id: 'edge-1', name: 'North tank Edge', sameSite: true, localName: 'edge-north.local', units: 3, online: true },
  { id: 'edge-3', name: 'Office Edge', sameSite: false, localName: '192.168.10.2', port: 18883, units: 0, online: true },
];

/** Rows for an Edge page's Units tab; times are offsets from `now`. */
export function demoEdgeUnitRows(now: number = Date.UTC(2026, 11, 11, 9, 0, 0)): EdgeUnitRow[] {
  return [
    { unitId: 'u-1', name: 'Tank level 1', serial: 'RLTK-541-000183', state: 'connected', attachedAt: now - 6 * 86_400_000 },
    { unitId: 'u-2', name: 'Tank level 2', serial: 'RLTK-541-000184', state: 'moving', deadline: now + 187_000, attachedAt: now - 113_000 },
    { unitId: 'u-3', name: 'Inlet valve', serial: 'RLTK-512-004410', state: 'accepted', attachedAt: now - 3_600_000 },
  ];
}

export type DemoEdgeOptions = {
  edges?: EdgeSummary[];
  /** Where the unit starts. Default: direct. */
  link?: EdgeLink;
  /** What the simulated unit does after a move starts: comes back the new way (`confirm`, default) or never (`revert`). */
  outcome?: 'confirm' | 'revert';
  /** How long the unit takes to come back the new way. Default 4 s. */
  comeBackMs?: number;
  /** The confirm window in seconds. Default 300. */
  windowSeconds?: number;
  /** The unit is offline: attach and detach are refused. */
  offline?: boolean;
  /** The clock (tests move it on). Default `Date.now`. */
  clock?: () => number;
};

/**
 * An in-memory unit for the showcase and the tests: lists `DEMO_EDGES`, starts a move on attach or detach and, read again with
 * `getMove`, confirms it after `comeBackMs` (`outcome: 'confirm'`) or reverts it when the window ends (`outcome: 'revert'`).
 */
export function createDemoEdgeAdapter(o: DemoEdgeOptions = {}): EdgeAdapter {
  const clock = o.clock ?? Date.now;
  const edges = o.edges ?? DEMO_EDGES;
  const windowMs = (o.windowSeconds ?? EDGE_CONFIRM_WINDOW_S) * 1000;
  const comeBackMs = o.comeBackMs ?? 4000;
  let link: EdgeLink = o.link ?? { via: 'direct' };
  let move: EdgeMove | null = null;
  const wait = () => new Promise((r) => setTimeout(r, 0));

  const settle = () => {
    if (!move || move.state !== 'moving') return;
    const t = clock();
    if ((o.outcome ?? 'confirm') === 'confirm' && t >= move.startedAt + comeBackMs) {
      move = { ...move, state: move.direction === 'attach' ? 'attached' : 'detached', endedAt: t };
      link = move.direction === 'attach' ? { via: 'edge', edgeId: move.edgeId, edgeName: move.edgeName, edgeOnline: true } : { via: 'direct' };
    } else if (t >= move.deadline) {
      move = { ...move, state: 'reverted', endedAt: move.deadline };
    }
  };
  const guard = () => {
    if (o.offline) throw new EdgeApiError('offline', 409, 'device_offline');
    settle();
    if (move?.state === 'moving') throw new EdgeApiError('move running', 409, 'move_running');
  };

  return {
    async listEdges() {
      await wait();
      return edges.map((e) => ({ ...e }));
    },
    async attach(_unitId, input) {
      await wait(); guard();
      const edge = edges.find((e) => e.id === input.edgeId);
      if (!edge) throw new EdgeApiError('edge not found', 404, 'edge_not_found');
      const t = clock();
      move = {
        direction: 'attach', state: 'moving', edgeId: edge.id, edgeName: edge.name, host: input.host, port: input.port,
        startedAt: t, deadline: t + windowMs, edgeAccepted: true, endpointSent: true,
      };
      return { ...move };
    },
    async detach() {
      await wait(); guard();
      if (link.via !== 'edge') throw new EdgeApiError('not attached', 409, 'not_attached');
      const t = clock();
      move = { direction: 'detach', state: 'moving', edgeId: link.edgeId, edgeName: link.edgeName, startedAt: t, deadline: t + windowMs, endpointSent: true };
      return { ...move };
    },
    async getMove() {
      await wait();
      settle();
      return { link: { ...link }, move: move ? { ...move } : null };
    },
  };
}
