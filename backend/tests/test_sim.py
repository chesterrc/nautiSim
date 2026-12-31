import math

import pytest

from nautisim.sim import MAX_SPEED, MAX_TURN_RATE, SHIP_COUNT, Action, World


def place(world, **values):
    """Put ship-0 in a known pose."""
    ship = world.ships["ship-0"]
    for name, value in values.items():
        setattr(ship, name, value)
    return ship


def test_same_seed_and_actions_give_same_trajectory():
    first, second = World(seed=7), World(seed=7)
    actions = {"ship-0": Action(throttle=0.5, rudder=-0.25)}
    for _ in range(50):
        assert first.step(actions) == second.step(actions)


def test_different_seeds_give_different_ships():
    assert World(seed=1).state() != World(seed=2).state()
    assert World(seed=1).state() != World(seed=-1).state()


def test_reset_restores_the_initial_state():
    world = World()
    initial = world.reset(3)
    world.step({"ship-0": Action(throttle=1.0)})
    assert world.reset(3) == initial
    assert initial["tick"] == 0
    assert len(initial["ships"]) == SHIP_COUNT


@pytest.mark.parametrize(
    "heading, dx, dy", [(0.0, 5.0, 0.0), (math.pi / 2, 0.0, 5.0)]
)
def test_ship_moves_along_its_heading(heading, dx, dy):
    world = World()
    ship = place(world, x=500.0, y=500.0, heading=heading, speed=5.0)
    world.step()
    assert (ship.x, ship.y) == pytest.approx((500.0 + dx, 500.0 + dy))
    assert world.tick == 1


def test_positive_rudder_turns_counterclockwise_and_negative_wraps():
    world = World()
    ship = place(world, heading=0.0)
    world.step({"ship-0": Action(rudder=1.0)})
    assert ship.heading == pytest.approx(MAX_TURN_RATE)
    place(world, heading=0.0)
    world.step({"ship-0": Action(rudder=-1.0)})
    assert ship.heading == pytest.approx(math.tau - MAX_TURN_RATE)


def test_speed_stays_between_zero_and_maximum():
    world = World()
    ship = place(world, x=10.0, y=500.0, heading=0.0, speed=0.0)
    for _ in range(30):
        world.step({"ship-0": Action(throttle=1.0)})
    assert ship.speed == MAX_SPEED
    for _ in range(30):
        world.step({"ship-0": Action(throttle=-1.0)})
    assert ship.speed == 0.0


@pytest.mark.parametrize(
    "x, y, heading",
    [
        (999.0, 500.0, 0.0),
        (500.0, 999.0, math.pi / 2),
        (1.0, 500.0, math.pi),
        (500.0, 1.0, 3 * math.pi / 2),
    ],
)
def test_world_edge_stops_the_ship(x, y, heading):
    world = World()
    ship = place(world, x=x, y=y, heading=heading, speed=5.0)
    world.step()
    assert 0.0 <= ship.x <= world.width
    assert 0.0 <= ship.y <= world.height
    assert ship.speed == 0.0


def test_unknown_ship_leaves_world_unchanged():
    world = World()
    before = world.state()
    with pytest.raises(KeyError):
        world.step({"ghost": Action()})
    assert world.state() == before


def test_state_is_a_snapshot():
    world = World()
    snapshot = world.state()
    snapshot["ships"][0]["x"] = -1.0
    assert world.state()["ships"][0]["x"] != -1.0
