import { Group, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import ports from '../src/data/ports.json';
import { latLonToVector3 } from '../src/globe/geo.js';
import { findPort, pinPositions } from '../src/globe/ports.js';

describe('pinPositions', () => {
  it('places each pin at its latitude and longitude, on the surface', () => {
    const positions = pinPositions([
      { lat: 0, lon: 90 },
      { lat: -33.9, lon: 18.4 },
    ]);
    expect(positions).toHaveLength(6);
    [...latLonToVector3(0, 90).toArray(), ...latLonToVector3(-33.9, 18.4).toArray()]
      .forEach((value, i) => expect(positions[i]).toBeCloseTo(value));
  });
});

describe('findPort', () => {
  // A camera over 0°N 0°E looking at the centre of an 800×600 view.
  const camera = new PerspectiveCamera(45, 800 / 600);
  camera.position.set(3, 0, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const view = { globe: new Group(), camera, width: 800, height: 600 };
  const front = { name: 'front', lat: 0, lon: 0 };
  const back = { name: 'back', lat: 0, lon: 180 };

  it('finds the pin under the pointer', () => {
    expect(findPort([front], 400, 293, view)).toBe(front);
    expect(findPort([front], 440, 293, view)).toBeNull();
  });

  it('puts east to the right and north at the top', () => {
    const port = { lat: 20, lon: 30 };
    expect(findPort([port], 400, 293, view)).toBeNull();
    const point = latLonToVector3(20, 30).project(camera);
    const [x, y] = [(point.x + 1) * 400, (1 - point.y) * 300 - 7];
    expect(x).toBeGreaterThan(400);
    expect(y).toBeLessThan(293);
    expect(findPort([port], x, y, view)).toBe(port);
  });

  it('ignores pins on the far side of the globe', () => {
    expect(findPort([back], 400, 293, view)).toBeNull();
    expect(findPort([back, front], 400, 293, view)).toBe(front);
  });
});

describe('port data', () => {
  it('names every port, its city and country, at a valid position', () => {
    for (const { name, city, country, lat, lon } of ports) {
      expect(name && city && country).toBeTruthy();
      expect(Math.abs(lat)).toBeLessThanOrEqual(90);
      expect(Math.abs(lon)).toBeLessThanOrEqual(180);
    }
  });

  it.each([
    ['Singapore', 1.3, 103.7],
    ['Rotterdam', 51.9, 4.3],
    ['New York', 40.7, -74.0],
    ['Cape Town', -33.9, 18.4],
  ])('has %s where it is', (city, lat, lon) => {
    const port = ports.find((each) => each.city === city);
    expect(port.lat).toBeCloseTo(lat, 0);
    expect(port.lon).toBeCloseTo(lon, 0);
  });
});
