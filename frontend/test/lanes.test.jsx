import { render, screen } from '@testing-library/react';
import { Group } from 'three';
import { describe, expect, it, vi } from 'vitest';
import lanes from '../src/data/lanes.json';
import land from '../src/data/land.json';
import LaneNote from '../src/globe/LaneNote.jsx';
import { latLonToVector3 } from '../src/globe/geo.js';
import { laneDots, lanesLayer } from '../src/globe/lanes.js';
import { layers } from '../src/globe/layers.js';

const toLatLon = ({ x, y, z }) => [
  (Math.asin(y / Math.hypot(x, y, z)) * 180) / Math.PI,
  (Math.atan2(-z, x) * 180) / Math.PI,
];

/** Even-odd test over all rings of all polygons, as drawEarth fills them. */
const isLand = (lat, lon) =>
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

const inPassage = (lat, lon) =>
  lanes.passages.some(
    ([west, south, east, north]) => lon >= west && lon <= east && lat >= south && lat <= north,
  );

/** Points along a lane no more than 0.008 radians apart, closer than the dots. */
const samples = (points) => {
  const corners = points.map(([lon, lat]) => latLonToVector3(lat, lon));
  return corners.slice(1).flatMap((to, i) => {
    const steps = Math.ceil(corners[i].angleTo(to) / 0.008);
    return Array.from({ length: steps + 1 }, (_, step) => corners[i].clone().lerp(to, step / steps));
  });
};

describe('laneDots', () => {
  it('spaces dots evenly along the surface, across several points', () => {
    const dots = laneDots([
      [0, 0],
      [1, 0],
      [10, 0],
    ]);
    expect(dots.length).toBeGreaterThan(10);
    dots.forEach((dot) => expect(dot.length()).toBeCloseTo(1.002, 5));
    for (let i = 1; i < dots.length; i++) {
      expect(dots[i].angleTo(dots[i - 1])).toBeCloseTo(0.016, 5);
    }
    expect(toLatLon(dots[0])[1]).toBeCloseTo(0);
    expect(toLatLon(dots.at(-1))[1]).toBeGreaterThan(9);
  });

  it('takes the short way over 180°', () => {
    const longitudes = laneDots([
      [179, 40],
      [-179, 40],
    ]).map((dot) => Math.abs(toLatLon(dot)[1]));
    expect(Math.min(...longitudes)).toBeGreaterThan(178.9);
  });
});

describe('lane data', () => {
  it('keeps every dot and the line between them off drawn land, apart from canals and straits', () => {
    const onLand = lanes.lanes.flatMap((lane) =>
      [...laneDots(lane.points), ...samples(lane.points)]
        .map(toLatLon)
        .filter(([lat, lon]) => !inPassage(lat, lon) && isLand(lat, lon))
        .map((place) => [lane.from, lane.to, ...place]),
    );
    expect(onLand).toEqual([]);
  });

  it('allows land only in small areas', () => {
    for (const [west, south, east, north] of lanes.passages) {
      expect(east - west).toBeLessThanOrEqual(2);
      expect(north - south).toBeLessThanOrEqual(4);
    }
  });

  it('joins lanes that share a waypoint', () => {
    const ends = new Map();
    for (const { from, to, points } of lanes.lanes) {
      for (const [name, point] of [
        [from, points[0]],
        [to, points.at(-1)],
      ]) {
        expect(point).toEqual(ends.get(name) ?? point);
        ends.set(name, point);
      }
    }
  });
});

describe('lanesLayer', () => {
  it('is a globe layer that adds the dots', () => {
    expect(layers).toContain(lanesLayer);
    const globe = new Group();
    lanesLayer({ globe });
    const total = lanes.lanes.reduce((sum, lane) => sum + laneDots(lane.points).length, 0);
    expect(globe.children[0].isPoints).toBe(true);
    expect(globe.children[0].geometry.getAttribute('position').count).toBe(total);
  });
});

describe('dot size', () => {
  it('leaves the device pixel ratio to three.js', () => {
    vi.stubGlobal('devicePixelRatio', 2);
    const globe = new Group();
    lanesLayer({ globe });
    expect(globe.children[0].material.size).toBe(2.5);
    vi.unstubAllGlobals();
  });
});

describe('LaneNote', () => {
  it('says what the lines are and credits the data', () => {
    const { container } = render(<LaneNote />);
    expect(container.textContent).toContain(
      'approximate corridors derived from 2015-2021 commercial-vessel AIS position density',
    );
    expect(container.textContent).toContain('Connected places are chosen by hand.');
    expect(container.textContent).toContain('not for navigation');
    expect(container.textContent).toContain(
      'The World Bank: Global Shipping Traffic Density: IMF World Seaborne Trade Monitoring System ' +
        '(Cerdeiro, Komaromi, Liu and Saeed, 2020). Modified from the original; CC BY 4.0.',
    );
    expect(screen.getByRole('link', { name: 'Global Shipping Traffic Density' }).href).toBe(
      'https://datacatalog.worldbank.org/search/dataset/0037580/global-shipping-traffic-density',
    );
    expect(screen.getByRole('link', { name: 'CC BY 4.0' }).href).toBe(
      'https://creativecommons.org/licenses/by/4.0/',
    );
  });
});
