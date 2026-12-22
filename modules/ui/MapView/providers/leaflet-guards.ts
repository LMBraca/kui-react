import type * as LeafletLib from 'leaflet';

/**
 * Leaflet 1.9 ends an animated zoom from a 250 ms timer (`_animateZoom` → `setTimeout(_onZoomTransitionEnd)`) that `map.remove()`
 * does not clear. A map unmounted inside that window (a card redrawn while its first fitBounds still animates, a page left during a
 * zoom) then moves its deleted pane and throws "Cannot read properties of undefined (reading '_leaflet_pos')" as an uncaught error.
 * The guard skips the end of a zoom on a map that was removed. It patches the prototype once per Leaflet copy, and leaves a Leaflet
 * without that method (a later major) alone; leaflet-guards.test.ts fails once Leaflet itself stops throwing, so it can go then.
 */
const GUARDED = Symbol.for('kui.leaflet.zoomEndGuard');

type MapProto = { _onZoomTransitionEnd?: (this: MapState) => void; [GUARDED]?: boolean };
type MapState = { _mapPane?: unknown; _animatingZoom?: boolean };

export function guardLeaflet(L: typeof LeafletLib): void {
  const proto = L.Map.prototype as unknown as MapProto;
  const end = proto._onZoomTransitionEnd;
  if (typeof end !== 'function' || proto[GUARDED]) return;
  proto._onZoomTransitionEnd = function guardedZoomEnd(this: MapState) {
    if (!this._mapPane) {
      this._animatingZoom = false;
      return;
    }
    end.call(this);
  };
  proto[GUARDED] = true;
}
