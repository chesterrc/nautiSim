import { portsLayer } from './ports.js';
import { lanesLayer } from './lanes.js';

/**
 * Things drawn on top of the globe, such as port pins or shipping lines.
 *
 * A layer is a function, called once when the globe is built:
 *
 *   ({ globe, camera, canvas, container }) => cleanup (optional)
 *
 * - Add three.js objects to `globe` (a THREE.Group). The Earth has radius 1;
 *   place points with latLonToVector3(lat, lon, radius) from ./geo.js, using a
 *   radius slightly above 1. The Earth hides whatever is on its far side.
 * - Geometries, materials and textures in `globe` are disposed for you. Return a
 *   function only to undo other things, such as event listeners.
 * - `camera`, `canvas` and `container` are for hovering and labels.
 */
export const layers = [portsLayer, lanesLayer];
