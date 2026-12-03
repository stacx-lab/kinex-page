"""Solve a 2x2 cube from its sticker colours, or check that given turns solve it.

args: state, the 24 sticker colours in the order the inspection reads them (faces L, R, F,
B, D and U, four stickers each); then either max_depth, to search for a shortest solution
in U, R and F turns, or moves, to replay those turns. U, R and F turn the layer of that
face clockwise as seen from outside; the down-left-back corner stays fixed.

  exec .kinex/programs/solve_cube.py state="ORYROBRWGBGOBGYBYRWGWWYO" max_depth=10
  exec .kinex/programs/solve_cube.py state="ORYROBRWGBGOBGYBYRWGWWYO" moves=["R","U'","B","D'"]
"""
from collections import deque

import numpy as np
from kinex import args, finish

FACES = "URFDLB"
# Outward normal, right and down directions of each face as seen from outside; x right, y up, z front.
_AXES = {"U": ((0, 1, 0), (1, 0, 0), (0, 0, 1)), "R": ((1, 0, 0), (0, 0, -1), (0, -1, 0)),
         "F": ((0, 0, 1), (1, 0, 0), (0, -1, 0)), "D": ((0, -1, 0), (1, 0, 0), (0, 0, -1)),
         "L": ((-1, 0, 0), (0, 0, 1), (0, -1, 0)), "B": ((0, 0, -1), (-1, 0, 0), (0, -1, 0))}


def _stickers():
    keys = []
    for face in FACES:
        n, r, d = (np.array(v) for v in _AXES[face])
        for row in (-1, 1):
            for column in (-1, 1):
                keys.append((tuple(n + r * column + d * row), tuple(n)))
    return keys


_KEYS = _stickers()
_INDEX = {key: i for i, key in enumerate(_KEYS)}


def _turn(face):
    """The sticker permutation of a clockwise quarter turn of a face's layer."""
    axis = np.array(_AXES[face][0])
    # Clockwise seen from outside is a -90 degree rotation about the outward normal.
    k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
    rotate = np.round(np.eye(3) + np.sin(-np.pi / 2) * k + (1 - np.cos(-np.pi / 2)) * (k @ k)).astype(int)
    permutation = list(range(24))
    for i, (corner, normal) in enumerate(_KEYS):
        if np.dot(corner, axis) == 1:
            permutation[_INDEX[(tuple(rotate @ corner), tuple(rotate @ normal))]] = i
    return permutation


_QUARTER = {face: _turn(face) for face in FACES}


def _moves():
    table = {}
    for face, quarter in _QUARTER.items():
        double = [quarter[i] for i in quarter]
        table[face], table[face + "2"] = quarter, double
        table[face + "'"] = [double[i] for i in quarter]
    return table


MOVES = _moves()


# Where each recorded sticker sits: face (in FACES order) and that face's reading order,
# as (recorded face, reading of its four stickers) for U R F D L B.
_RECORDED = ((5, (1, 3, 0, 2)), (1, (1, 3, 0, 2)), (2, (1, 3, 0, 2)),
             (4, (0, 2, 1, 3)), (0, (3, 1, 2, 0)), (3, (0, 1, 2, 3)))
_READ = [4 * face + order[i] for face, order in _RECORDED for i in range(4)]


def _internal(state):
    return "".join(state[i] for i in _READ)


def _apply(state, moves):
    for move in moves:
        state = "".join(state[i] for i in MOVES[move])
    return state


def apply(state: str, moves) -> str:
    """The recorded-order state after a sequence of turns, such as ["R", "U'", "F2"]."""
    after = _apply(_internal(state), moves)
    out = [""] * 24
    for i, j in enumerate(_READ):
        out[j] = after[i]
    return "".join(out)


def _goal(state):
    """The solved state that keeps the down-left-back corner, which U, R and F never move."""
    corners = {}
    for i, (corner, _) in enumerate(_KEYS):
        corners.setdefault(corner, set()).add(state[i])
    together = {(a, b) for colours in corners.values() for a in colours for b in colours}
    colour = {face: state[_INDEX[((-1, -1, -1), _AXES[face][0])]] for face in "DLB"}
    for face, opposite in (("U", "D"), ("R", "L"), ("F", "B")):
        candidates = {c for c in set(state) if c != colour[opposite] and (c, colour[opposite]) not in together}
        if len(candidates) != 1:
            raise ValueError("not a valid cube state")
        colour[face] = candidates.pop()
    return "".join(colour[f] * 4 for f in FACES)


def solve(state: str, max_depth: int = 11) -> list:
    """A shortest solution in U, R and F turns, by bidirectional breadth-first search.
    Every 2x2 state is solvable in 11 such turns."""
    if len(state) != 24 or any(state.count(c) != 4 for c in set(state)):
        raise ValueError("a state is 24 stickers of six colours, four each")
    state = _internal(state)
    goal = _goal(state)
    names = [m for m in MOVES if m[0] in "URF"]
    inverse = {m: m[0] + ("'" if len(m) == 1 else "2" if m[1] == "2" else "") for m in names}
    seen = [{state: []}, {goal: []}]
    frontier = [deque([state]), deque([goal])]
    for depth in range(max_depth + 1):
        side = depth % 2
        for meeting in set(seen[0]) & set(seen[1]):
            return seen[0][meeting] + [inverse[m] for m in reversed(seen[1][meeting])]
        for _ in range(len(frontier[side])):
            current = frontier[side].popleft()
            for move in names:
                following = _apply(current, [move])
                if following not in seen[side]:
                    seen[side][following] = seen[side][current] + [move]
                    frontier[side].append(following)
    raise ValueError(f"no solution within {max_depth} turns")


def replay(state: str, moves) -> bool:
    """Whether the turns leave every face one colour."""
    after = _apply(_internal(state), moves)
    return all(len(set(after[i:i + 4])) == 1 for i in range(0, 24, 4))


request = args()
if "moves" in request:
    finish({"solved": replay(request["state"], request["moves"])})
else:
    moves = solve(request["state"], request.get("max_depth", 11))
    finish({"moves": moves, "solved": replay(request["state"], moves)})
