import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { headingToRotationY, simToScene } from '../src/mapping.js';
import { syncShips } from '../src/scene/ships.js';

const bounds = { width: 1000, height: 600 };

describe('coordinate mapping', () => {
  it.each([
    ['bottom-left', 0, 0, -500, 300],
    ['bottom-right', 1000, 0, 500, 300],
    ['top-left', 0, 600, -500, -300],
    ['centre', 500, 300, 0, 0],
  ])('maps %s onto the ground plane', (_name, x, y, sceneX, sceneZ) => {
    expect(simToScene(x, y, bounds)).toEqual({ x: sceneX, y: 0, z: sceneZ });
  });

  // The bow must point the same way the ship would move in the sim.
  it.each([0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7, 4])(
    'points the bow along heading %f without mirroring',
    (heading) => {
      const bow = new THREE.Vector3(1, 0, 0).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        headingToRotationY(heading),
      );
      const from = simToScene(500, 300, bounds);
      const to = simToScene(500 + Math.cos(heading), 300 + Math.sin(heading), bounds);
      expect(bow.x).toBeCloseTo(to.x - from.x);
      expect(bow.z).toBeCloseTo(to.z - from.z);
    },
  );
});

describe('syncShips', () => {
  it('adds, moves and removes meshes to match the state', () => {
    const group = new THREE.Group();
    const meshes = new Map();
    const ship = { id: 'a', x: 0, y: 0, heading: 0, speed: 0 };

    syncShips(group, meshes, { bounds, ships: [ship, { ...ship, id: 'b' }] });
    const mesh = meshes.get('a');
    expect(group.children).toHaveLength(2);

    syncShips(group, meshes, {
      bounds,
      ships: [{ ...ship, x: 750, y: 450, heading: Math.PI / 2 }],
    });
    expect(group.children).toEqual([mesh]);
    expect(mesh.position.toArray()).toEqual([250, 0, -150]);
    mesh.updateMatrixWorld();
    const bow = mesh.getWorldDirection(new THREE.Vector3()); // local +z
    bow.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); // local +x
    expect(bow.z).toBeCloseTo(-1);
  });
});
