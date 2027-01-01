import { describe, expect, it, vi } from 'vitest';
import land from '../src/data/land.json';
import { COLORS, drawEarth } from '../src/globe/earthTexture.js';
import { latLonToVector3 } from '../src/globe/geo.js';

describe('latLonToVector3', () => {
  it.each([
    ['0°N 0°E', 0, 0, [1, 0, 0]],
    ['0°N 90°E', 0, 90, [0, 0, -1]],
    ['0°N 90°W', 0, -90, [0, 0, 1]],
    ['0°N 180°', 0, 180, [-1, 0, 0]],
    ['the north pole', 90, 0, [0, 1, 0]],
    ['the south pole', -90, 45, [0, -1, 0]],
  ])('places %s', (_name, lat, lon, expected) => {
    latLonToVector3(lat, lon)
      .toArray()
      .forEach((value, i) => expect(value).toBeCloseTo(expected[i]));
  });

  it('scales with the radius', () => {
    expect(latLonToVector3(35, 139, 2).length()).toBeCloseTo(2);
  });
});

/** Even-odd test over all rings of all polygons, as drawEarth fills them. */
const isLand = (lon, lat) =>
  land.some((rings) => {
    let inside = false;
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        const [[x1, y1], [x2, y2]] = [ring[i - 1], ring[i]];
        if (y1 > lat !== y2 > lat && lon < x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1)) {
          inside = !inside;
        }
      }
    }
    return inside;
  });

describe('land data', () => {
  it.each([
    ['the Sahara', 10, 22, true],
    ['central Australia', 134, -25, true],
    ['Antarctica', 60, -80, true],
    ['the mid Atlantic', -35, 20, false],
    ['the mid Pacific', -150, 0, false],
    ['the Caspian Sea', 51, 42, false],
  ])('has %s right', (_name, lon, lat, expected) => {
    expect(isLand(lon, lat)).toBe(expected);
  });
});

describe('drawEarth', () => {
  it('fills the ocean, then draws land at its longitude and latitude', () => {
    const calls = [];
    const context = new Proxy(
      {},
      {
        get: (target, name) => target[name] ?? vi.fn((...args) => calls.push([name, ...args])),
        set: (target, name, value) => {
          calls.push([name, value]);
          return true;
        },
      },
    );
    drawEarth(context, 360, 180, [[[[0, 0], [90, 45]]]]);
    expect(calls.slice(0, 2)).toEqual([
      ['fillStyle', COLORS.ocean],
      ['fillRect', 0, 0, 360, 180],
    ]);
    expect(calls).toContainEqual(['moveTo', 180, 90]);
    expect(calls).toContainEqual(['lineTo', 270, 45]);
  });
});
