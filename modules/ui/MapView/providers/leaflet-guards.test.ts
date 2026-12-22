import { describe, expect, it } from 'vitest';
import L from 'leaflet';
import { guardLeaflet } from './leaflet-guards';

type Internals = { _animatingZoom?: boolean; _animateToCenter?: unknown; _animateToZoom?: number; _onZoomTransitionEnd: () => void };

/** A map whose animated zoom is still running when it is removed, as react-leaflet removes a map that unmounts mid-zoom. */
function removedMidZoom(): Internals {
  const div = document.createElement('div');
  document.body.appendChild(div);
  const map = L.map(div).setView([39, 35], 5);
  const internals = map as unknown as Internals;
  // what `_animateZoom` leaves for its timer: the zoom is running towards a centre and a level
  internals._animatingZoom = true;
  internals._animateToCenter = map.getCenter();
  internals._animateToZoom = 6;
  map.remove();
  div.remove();
  return internals;
}

describe('guardLeaflet', () => {
  // The order matters: the guard patches Leaflet's prototype for the rest of the file.
  it('Leaflet itself still throws when a zoom ends on a removed map (drop the guard once this fails)', () => {
    expect(() => removedMidZoom()._onZoomTransitionEnd()).toThrow(/_leaflet_pos/);
  });

  it('the end of a zoom on a removed map does nothing', () => {
    guardLeaflet(L);
    const map = removedMidZoom();
    expect(() => map._onZoomTransitionEnd()).not.toThrow();
    expect(map._animatingZoom).toBe(false);
  });

  it('patches once', () => {
    const before = (L.Map.prototype as unknown as Internals)._onZoomTransitionEnd;
    guardLeaflet(L);
    expect((L.Map.prototype as unknown as Internals)._onZoomTransitionEnd).toBe(before);
  });
});
