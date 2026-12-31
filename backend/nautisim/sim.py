"""In-memory 2D ocean world with simple deterministic kinematics.

No Flask imports here, so an RL environment can drive ``World`` directly
through ``reset`` and ``step``.

Units are metres, seconds and radians. The origin is bottom-left and heading 0
points along +x, increasing counterclockwise.
"""

import math
import random
from dataclasses import asdict, dataclass

WIDTH = 1000.0
HEIGHT = 1000.0
SHIP_COUNT = 3
DT = 1.0  # seconds per tick
MAX_SPEED = 10.0  # m/s
MAX_ACCEL = 1.0  # m/s^2 at full throttle
MAX_TURN_RATE = math.radians(10)  # rad/s at full rudder
SPAWN_MARGIN = 100.0


@dataclass
class Ship:
    id: str
    x: float
    y: float
    heading: float
    speed: float


@dataclass(frozen=True)
class Action:
    throttle: float = 0.0  # -1..1, negative slows the ship (no reversing)
    rudder: float = 0.0  # -1..1, positive turns counterclockwise


def _clamp(value, low, high):
    return max(low, min(high, value))


def _wrap_angle(angle):
    """Wrap an angle into [0, 2*pi)."""
    wrapped = angle % math.tau
    # A tiny negative input can round up to exactly tau.
    return 0.0 if wrapped >= math.tau else wrapped


class World:
    def __init__(self, seed=0):
        self.width = WIDTH
        self.height = HEIGHT
        self.reset(seed)

    def reset(self, seed=0):
        """Start a new episode. The same seed always gives the same ships."""
        # Seeding with a string keeps seeds n and -n distinct.
        rng = random.Random(str(seed))
        self.tick = 0
        self.ships = {}
        for index in range(SHIP_COUNT):
            ship = Ship(
                id=f"ship-{index}",
                x=rng.uniform(SPAWN_MARGIN, self.width - SPAWN_MARGIN),
                y=rng.uniform(SPAWN_MARGIN, self.height - SPAWN_MARGIN),
                heading=rng.uniform(0.0, math.tau),
                speed=rng.uniform(1.0, MAX_SPEED / 2),
            )
            self.ships[ship.id] = ship
        return self.state()

    def step(self, actions=None):
        """Advance one tick.

        ``actions`` maps ship id to ``Action``. Ships without an entry get a
        neutral action, so they keep their speed and heading.
        """
        actions = actions or {}
        unknown = set(actions) - set(self.ships)
        if unknown:
            raise KeyError(f"unknown ship id: {sorted(unknown)[0]}")

        for ship_id, ship in self.ships.items():
            self._move(ship, actions.get(ship_id, Action()))
        self.tick += 1
        return self.state()

    def _move(self, ship, action):
        throttle = _clamp(action.throttle, -1.0, 1.0)
        rudder = _clamp(action.rudder, -1.0, 1.0)

        ship.heading = _wrap_angle(ship.heading + rudder * MAX_TURN_RATE * DT)
        ship.speed = _clamp(ship.speed + throttle * MAX_ACCEL * DT, 0.0, MAX_SPEED)

        x = ship.x + ship.speed * math.cos(ship.heading) * DT
        y = ship.y + ship.speed * math.sin(ship.heading) * DT
        ship.x = _clamp(x, 0.0, self.width)
        ship.y = _clamp(y, 0.0, self.height)
        # Running into the edge of the world stops the ship.
        if ship.x != x or ship.y != y:
            ship.speed = 0.0

    def state(self):
        """Return a JSON-ready snapshot that does not alias the live ships."""
        return {
            "tick": self.tick,
            "bounds": {"width": self.width, "height": self.height},
            "ships": [asdict(ship) for ship in self.ships.values()],
        }
