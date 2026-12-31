import * as THREE from 'three';
import { headingToRotationY, simToScene } from '../mapping.js';

const HULL_COLORS = [0xe4572e, 0xf3a712, 0xa8c686, 0xd7263d, 0xf4f1de, 0x9b5de5];

/**
 * An original low-poly ship of length 1 with its bow along +x, built from a
 * pointed extruded hull, a deck house and a mast.
 */
export function createShipMesh(color) {
  const outline = new THREE.Shape();
  outline.moveTo(0.5, 0);
  outline.lineTo(0.2, 0.15);
  outline.lineTo(-0.5, 0.15);
  outline.lineTo(-0.5, -0.15);
  outline.lineTo(0.2, -0.15);
  outline.closePath();

  const hullGeometry = new THREE.ExtrudeGeometry(outline, { depth: 0.12, bevelEnabled: false });
  hullGeometry.rotateX(-Math.PI / 2); // lay the outline flat, extrude upwards

  const hull = new THREE.Mesh(hullGeometry, new THREE.MeshStandardMaterial({ color }));
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.2), white);
  cabin.position.set(-0.25, 0.18, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.25), white);
  mast.position.set(0.05, 0.245, 0);

  const ship = new THREE.Group();
  ship.add(hull, cabin, mast);
  return ship;
}

export function disposeObject(object) {
  object.traverse((child) => {
    child.geometry?.dispose();
    child.material?.dispose();
  });
}

/**
 * The contract carries no ship dimensions, so ships are drawn at a size relative
 * to the world to stay visible. They are not to scale.
 */
export function shipLength(bounds) {
  return Math.max(bounds.width, bounds.height) * 0.04;
}

/** Make the children of `group` match `state.ships`. `meshes` maps id -> mesh. */
export function syncShips(group, meshes, state) {
  const seen = new Set();
  const length = shipLength(state.bounds);

  for (const ship of state.ships) {
    seen.add(ship.id);
    let mesh = meshes.get(ship.id);
    if (!mesh) {
      mesh = createShipMesh(HULL_COLORS[meshes.size % HULL_COLORS.length]);
      mesh.name = ship.id;
      meshes.set(ship.id, mesh);
      group.add(mesh);
    }
    const position = simToScene(ship.x, ship.y, state.bounds);
    mesh.position.set(position.x, position.y, position.z);
    mesh.rotation.y = headingToRotationY(ship.heading);
    mesh.scale.setScalar(length);
  }

  for (const [id, mesh] of meshes) {
    if (seen.has(id)) continue;
    group.remove(mesh);
    disposeObject(mesh);
    meshes.delete(id);
  }
}
