import { Vector3 } from 'three';

/**
 * Position of a latitude and longitude (degrees) on a globe centred at the
 * origin. Matches the texture mapping of THREE.SphereGeometry: +y is the north
 * pole, +x is 0°E on the equator and -z is 90°E.
 */
export function latLonToVector3(lat, lon, radius = 1) {
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180;
  return new Vector3(
    radius * Math.cos(phi) * Math.cos(lambda),
    radius * Math.sin(phi),
    -radius * Math.cos(phi) * Math.sin(lambda),
  );
}
