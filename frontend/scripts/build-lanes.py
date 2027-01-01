"""Derive src/data/lanes.json from the World Bank commercial-vessel density raster.

Usage: python build-lanes.py ShipDensity_Commercial1.tif

Needs numpy, scipy, tifffile, imagecodecs and Pillow. See src/data/README.md for
where to get the raster and for the rule that picks the lanes.
"""

import json
import sys
from pathlib import Path

import numpy as np
import tifffile
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

DATA = Path(__file__).resolve().parent.parent / "src" / "data"

# The routing grid: 0.1 degree cells, from the raster's top edge southwards.
CELL = 0.1
SOURCE_CELL = 0.005
TOP = 85.0
WIDTH = 3600
HEIGHT = 1700

# (latitude, longitude) of the places the lanes connect.
WAYPOINTS = {
    "Rotterdam approach": (52.05, 3.6),
    "Dover Strait": (51.0, 1.45),
    "Ushant": (48.8, -5.8),
    "Strait of Gibraltar": (35.95, -5.6),
    "Port Said": (31.5, 32.35),
    "Bab-el-Mandeb": (12.6, 43.4),
    "Persian Gulf": (26.8, 50.6),
    "Strait of Hormuz": (26.5, 56.5),
    "Mumbai approach": (18.8, 72.5),
    "South of Sri Lanka": (5.7, 80.6),
    "North of Sumatra": (6.0, 95.0),
    "Singapore Strait": (1.2, 103.8),
    "Hong Kong approach": (22.0, 114.3),
    "Shanghai approach": (31.0, 122.8),
    "Busan approach": (34.9, 129.2),
    "Tokyo Bay approach": (34.6, 139.8),
    "Port Hedland": (-20.0, 118.5),
    "Lombok Strait": (-8.7, 115.8),
    "Cape of Good Hope": (-35.4, 19.0),
    "Santos": (-24.3, -46.2),
    "River Plate": (-35.4, -55.5),
    "Off Recife": (-7.5, -34.3),
    "New York approach": (40.4, -73.6),
    "Straits of Florida": (24.2, -81.0),
    "Houston approach": (28.9, -94.5),
    "Panama, Caribbean side": (9.45, -79.92),
    "Panama, Pacific side": (8.85, -79.5),
    "Los Angeles approach": (33.6, -118.3),
}

LEGS = [
    ("Rotterdam approach", "Dover Strait"),
    ("Dover Strait", "Ushant"),
    ("Ushant", "Strait of Gibraltar"),
    ("Strait of Gibraltar", "Port Said"),
    ("Port Said", "Bab-el-Mandeb"),
    ("Bab-el-Mandeb", "South of Sri Lanka"),
    ("Persian Gulf", "Strait of Hormuz"),
    ("Strait of Hormuz", "Mumbai approach"),
    ("Strait of Hormuz", "South of Sri Lanka"),
    ("South of Sri Lanka", "North of Sumatra"),
    ("North of Sumatra", "Singapore Strait"),
    ("Singapore Strait", "Hong Kong approach"),
    ("Hong Kong approach", "Shanghai approach"),
    ("Shanghai approach", "Busan approach"),
    ("Shanghai approach", "Tokyo Bay approach"),
    ("Singapore Strait", "Lombok Strait"),
    ("Lombok Strait", "Port Hedland"),
    ("Tokyo Bay approach", "Los Angeles approach"),
    ("Los Angeles approach", "Panama, Pacific side"),
    ("Panama, Pacific side", "Panama, Caribbean side"),
    ("Panama, Caribbean side", "Straits of Florida"),
    ("Straits of Florida", "Houston approach"),
    ("Straits of Florida", "New York approach"),
    ("New York approach", "Ushant"),
    ("New York approach", "Strait of Gibraltar"),
    ("Ushant", "Off Recife"),
    ("Off Recife", "Santos"),
    ("Santos", "River Plate"),
    ("Santos", "Cape of Good Hope"),
    ("Cape of Good Hope", "Ushant"),
    ("Cape of Good Hope", "Singapore Strait"),
]

# Canals and straits that the globe's 1:110m land narrows or closes, as
# (west, south, east, north). Only here may a lane cross drawn land.
PASSAGES = {
    "Strait of Gibraltar": (-6.1, 35.7, -4.9, 36.4),
    "Suez Canal and Gulf of Suez": (32.1, 27.5, 34.1, 31.4),
    "Singapore Strait": (103.2, 1.0, 104.5, 1.6),
    "Panama Canal": (-80.1, 8.7, -79.3, 9.5),
}


def read_density(path):
    """Sum the 0.005 degree position counts into the routing grid."""
    page = tifffile.TiffFile(path).pages[0]
    height, width = page.shape
    factor = round(CELL / SOURCE_CELL)
    grid = np.zeros((HEIGHT, WIDTH))
    for data, index, shape in page.segments():
        if data is None:
            continue
        top, left = index[-3], index[-2]
        tile = data.reshape(shape[-3], shape[-2]).astype(np.float64)
        # The raster is a few columns wider than 360 degrees; drop the overlap.
        tile = tile[: min(height, HEIGHT * factor) - top, : min(width, WIDTH * factor) - left]
        tile[(tile < 0) | (tile == 2147483647)] = 0
        if not tile.size or not tile.any():
            continue
        rows, row_start = np.unique((np.arange(tile.shape[0]) + top) // factor, return_index=True)
        cols, col_start = np.unique((np.arange(tile.shape[1]) + left) // factor, return_index=True)
        sums = np.add.reduceat(np.add.reduceat(tile, row_start, axis=0), col_start, axis=1)
        grid[np.ix_(rows, cols)] += sums
    return grid


def to_cell(lat, lon):
    return int((TOP - lat) / CELL), int((lon + 180) / CELL) % WIDTH


def to_lonlat(row, col):
    return (col + 0.5) * CELL - 180, TOP - (row + 0.5) * CELL


def land_mask():
    """True for cells holding any land the globe draws, outside the passages."""
    fine = 5  # draw at this many times the grid, so coastal cells count as land
    image = Image.new("1", (WIDTH * fine, HEIGHT * fine), 0)
    draw = ImageDraw.Draw(image)
    for rings in json.loads((DATA / "land.json").read_text()):
        for i, ring in enumerate(rings):
            points = [
                ((lon + 180) / CELL * fine, (TOP - lat) / CELL * fine) for lon, lat in ring
            ]
            draw.polygon(points, fill=1 if i == 0 else 0)
    mask = np.array(image, dtype=bool).reshape(HEIGHT, fine, WIDTH, fine).any(axis=(1, 3))
    for west, south, east, north in PASSAGES.values():
        top, left = to_cell(north, west)
        bottom, right = to_cell(south, east)
        mask[top : bottom + 1, left : right + 1] = False
    return mask


def build_graph(weight):
    """8-connected grid, wrapping at 180 degrees; edges cost distance x weight."""
    ids = np.arange(HEIGHT * WIDTH).reshape(HEIGHT, WIDTH)
    lat = np.radians(TOP - (np.arange(HEIGHT) + 0.5) * CELL)
    starts, ends, costs = [], [], []
    for down, right in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a = ids[: HEIGHT - down]
        b = np.roll(ids, -right, axis=1)[down:]
        length = np.hypot(down, right * np.cos(lat[: HEIGHT - down]))
        cost = length[:, None] * (weight[: HEIGHT - down] + np.roll(weight, -right, axis=1)[down:]) / 2
        starts.append(a.ravel())
        ends.append(b.ravel())
        costs.append(cost.ravel())
    return csr_matrix(
        (np.concatenate(costs), (np.concatenate(starts), np.concatenate(ends))),
        shape=(ids.size, ids.size),
    )


def crosses(mask, a, b):
    """Whether the straight lon/lat segment a-b touches a masked cell."""
    steps = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) / (CELL / 4)) + 1
    for t in np.linspace(0, 1, steps + 1):
        lon, lat = a + (b - a) * t
        if mask[to_cell(lat, (lon + 180) % 360 - 180)]:
            return True
    return False


def simplify(points, mask, tolerance=0.15, longest=3.0):
    """Douglas-Peucker that never shortcuts across land."""
    a, b = points[0], points[-1]
    if len(points) <= 2:
        return [a, b]
    ab = b - a
    t = np.clip((points - a) @ ab / max(ab @ ab, 1e-12), 0, 1)
    distance = np.linalg.norm(points - a - t[:, None] * ab, axis=1)
    if distance.max() <= tolerance and np.linalg.norm(ab) <= longest and not crosses(mask, a, b):
        return [a, b]
    split = int(distance.argmax())
    if split in (0, len(points) - 1) or distance[split] <= tolerance:
        split = len(points) // 2
    return simplify(points[: split + 1], mask, tolerance, longest)[:-1] + simplify(
        points[split:], mask, tolerance, longest
    )


def main(raster):
    density = gaussian_filter(read_density(raster), 1.0, mode=("nearest", "wrap"))
    land = land_mask()
    # Busy water is cheap to cross. The square root keeps lanes from taking long
    # detours just to stay in the very busiest water.
    weight = np.sqrt(np.percentile(density[density > 0], 99) / (density + 1))
    weight = np.maximum(weight, 1.0)
    weight[land] *= 1000
    graph = build_graph(weight)

    lanes = []
    for start, end in LEGS:
        source = np.ravel_multi_index(to_cell(*WAYPOINTS[start]), weight.shape)
        target = np.ravel_multi_index(to_cell(*WAYPOINTS[end]), weight.shape)
        _, previous = dijkstra(graph, directed=False, indices=source, return_predecessors=True)
        path = [target]
        while path[-1] != source:
            path.append(previous[path[-1]])
        cells = [np.unravel_index(node, weight.shape) for node in reversed(path)]
        points = np.array([to_lonlat(*cell) for cell in cells])
        points[:, 0] = np.unwrap(points[:, 0], period=360)
        line = [
            [round(float((lon + 180) % 360 - 180), 2), round(float(lat), 2)]
            for lon, lat in simplify(points, land)
        ]
        on_land = sum(bool(land[cell]) for cell in cells)
        print(f"{start} - {end}: {len(line)} points, {on_land} cells on land", file=sys.stderr)
        lanes.append({"from": start, "to": end, "points": line})

    body = ",\n".join(json.dumps(lane, separators=(",", ":")) for lane in lanes)
    passages = json.dumps(list(PASSAGES.values()), separators=(",", ":"))
    (DATA / "lanes.json").write_text(
        f'{{"passages":{passages},\n"lanes":[\n{body}\n]}}\n', newline="\n"
    )


if __name__ == "__main__":
    main(sys.argv[1])
