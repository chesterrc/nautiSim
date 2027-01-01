import * as THREE from 'three';
import data from '../data/lanes.json';
import { latLonToVector3 } from './geo.js';

const RADIUS = 1.002; // just above the Earth's surface
const SPACING = 0.016; // between dots, in radians of arc (about 100 km)

/** Dot positions spaced evenly along a lane of [longitude, latitude] points. */
export function laneDots(points) {
  const corners = points.map(([lon, lat]) => latLonToVector3(lat, lon));
  const dots = [];
  let next = 0; // arc from the start of the segment to its first dot
  for (let i = 1; i < corners.length; i++) {
    const [from, to] = [corners[i - 1], corners[i]];
    const arc = from.angleTo(to);
    const axis = new THREE.Vector3().crossVectors(from, to).normalize();
    for (; next < arc; next += SPACING) {
      dots.push(from.clone().applyAxisAngle(axis, next).multiplyScalar(RADIUS));
    }
    next -= arc;
  }
  return dots;
}

/** Globe layer (see layers.js): the shipping lanes as dotted lines. */
export function lanesLayer({ globe }) {
  const geometry = new THREE.BufferGeometry().setFromPoints(
    data.lanes.flatMap((lane) => laneDots(lane.points)),
  );
  const material = new THREE.PointsMaterial({
    color: 0xffd75e,
    size: 2.5, // CSS pixels at any zoom; three.js applies the device pixel ratio
    sizeAttenuation: false,
  });
  globe.add(new THREE.Points(geometry, material));
}
