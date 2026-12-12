import type { EdgeAttachInput, EdgeMove, EdgeSummary, EdgeUnitState } from './types';

/**
 * What the Edge views read and write through. The host implements it over its API (next-boilerplate: `iot_gateway`'s site-endpoint
 * routes; the unit is told its new endpoint over mgmt/1); the kui-react demo implements it in memory (`demo-edge.ts`). A refusal
 * rejects with an `EdgeApiError` carrying a `reason` the views put into plain words (`device_offline`, `edge_full`, `forbidden`, …).
 */
export interface EdgeAdapter {
  /** The Edges this unit may be attached to (the unit's workspace), in any order: the dialog sorts them. */
  listEdges(unitId: string, signal?: AbortSignal): Promise<EdgeSummary[]>;
  /** Tells the Edge to accept the unit's serial and sends the unit its new endpoint; resolves with the move now running. */
  attach(unitId: string, input: EdgeAttachInput): Promise<EdgeMove>;
  /** Sends the unit back to connecting directly; resolves with the move now running. */
  detach(unitId: string): Promise<EdgeMove>;
  /** The unit's link and its running or last move. Read again while a move runs. */
  getMove(unitId: string, signal?: AbortSignal): Promise<EdgeUnitState>;
}

/** A refused call: the HTTP status and the reason code. */
export class EdgeApiError extends Error {
  readonly status: number;
  readonly reason?: string;
  constructor(message: string, status: number, reason?: string) {
    super(message);
    this.name = 'EdgeApiError';
    this.status = status;
    this.reason = reason;
  }
}

export function isEdgeApiError(e: unknown): e is EdgeApiError {
  return e instanceof EdgeApiError || (typeof e === 'object' && e !== null && (e as { name?: string }).name === 'EdgeApiError');
}
