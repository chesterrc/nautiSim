/**
 * Sim frame: origin bottom-left, x right, y up, metres; heading in radians,
 * 0 = +x, counterclockwise.
 *
 * Scene frame: three.js is Y-up, so the ground is the X-Z plane, centred on the
 * origin. Sim +x is scene +x and sim +y is scene -z. Seen from above this is a
 * pure rotation of the sim plane, so nothing is mirrored.
 */
export function simToScene(x, y, bounds) {
  return { x: x - bounds.width / 2, y: 0, z: bounds.height / 2 - y };
}

/**
 * Rotation about scene +y for a mesh whose bow points along local +x. Rotating
 * +x by this angle gives (cos h, 0, -sin h), the sim direction (cos h, sin h).
 */
export function headingToRotationY(heading) {
  return heading;
}
