---
title: Save programs and library functions
description: Save standalone task programs, add reusable functions to kinex.lib, call a subagent mid-program and read a program as a flow chart.
group: Guides
order: 40
label: Save programs
sources: ["docs/tools-and-skills.md", "docs/commands.md", "packages/core/README.md", "packages/core/src/commands.ts", "packages/core/src/tool/lib.txt", "packages/core/assets/python/kinex/lib/__init__.py"]
---

Most programs the agent runs with [`exec`](/docs/architecture/#execution-layer) are written for one moment and thrown away. Code worth keeping has two homes in the workspace:

```text
.kinex/
├── programs/        # standalone task programs, run by path
└── lib/             # library modules of reusable functions that programs import
```

<div class="code-pair">
<div>
<p class="pair-head"><b>Task program</b><code>.kinex/programs/pick.py</code></p>

```python
"""Pick up the object at a pose."""
import asyncio
from kinex import args, finish, lib, pose

async def main():
    at = pose(args()["at"])
    await lib.tabletop.reach(at)
    held = await lib.tabletop.grasp(0.02)
    finish({"held": held})

asyncio.run(main())
```

<p class="pair-note"><b>A whole task.</b> It reads <code>args()</code>, ends with <code>finish()</code> and runs on its own with <code>/exec</code>.</p>
</div>
<div>
<p class="pair-head"><b>Library function</b><code>.kinex/lib/tabletop.py</code></p>

```python
"""Tabletop manipulation for this cell."""
from kinex import device, lib, world

async def grasp(
    position: float, settle_s: float = 0.5
) -> bool:
    """Command the grip to position, wait
    settle_s and say whether it holds."""
    gripper = device("gripper")
    await gripper.topic("target").publish(
        {"data": position})
    await world.wait(settle_s)
    grasped = gripper.topic("grasped")
    return (await grasped.next()).data
```

<p class="pair-note"><b>A building block.</b> Programs call it as <code>lib.tabletop.grasp</code>; its signature and docstring are its contract.</p>
</div>
</div>

## Task programs

Ask the agent to keep a routine that worked:

> Save that as a program that takes the object and the target as arguments.

It writes the script to `.kinex/programs/`, reading inputs with `args()`. Anyone can run it from then on:

| Caller | How |
| --- | --- |
| You | `/exec .kinex/programs/pick_place.py object="red block" target="blue pad"` |
| The shell | `kinex run '/exec .kinex/programs/pick_place.py object="red block" target="blue pad"'` |
| The agent | `exec` with `file` and `args` |

- **No model in the loop.** `/exec` runs the Python file directly without an LLM turn or an approval prompt.
- **Same safety rules.** `/stop` or Escape cancels it, and any failure stops every actuator the program commanded.
- **Typed arguments.** `name=value` pairs parse as JSON when valid (`attempts=3`, `pose=[0.1,0.2]`, `object="red block"`) and as strings otherwise, or pass one JSON object.

## The function library

`kinex.lib` merges modules across four roots, nearest first:

1. the workspace's `.kinex/lib/`;
2. `.kinex/lib/` in ancestor directories;
3. `~/.config/kinex/lib/`, shared across workspaces;
4. the modules built into Kinex.

| Built-in module | Covers |
| --- | --- |
| `lib.frames` | Stamped `tf2` transforms between frames |
| `lib.images` | Camera frames, pixel arrays, PNG saving and projection geometry |
| `lib.kinematics` | URDF forward and seed-local inverse kinematics |
| `lib.motion` | Velocity- and acceleration-bounded joint and Cartesian paths |
| `lib.calibration` | Settled sampling and numerical solvers for [calibration](/docs/onboarding/#calibration) |

### Add your own functions

A library module is a plain Python file under `.kinex/lib/` with a module docstring and typed functions. Functions that touch devices or time are `async` and import `device` and `world` directly, as `reach` does next to `grasp` above:

```python
# .kinex/lib/tabletop.py
"""Tabletop manipulation for this cell."""
from kinex import device, lib, world

async def reach(at, move_s: float = 2.0) -> None:
    """Move the tool to the pose at, in arm:base, and wait until the move ends."""
    arm, model = device("arm"), lib.kinematics.joint_model("arm")
    state = await arm.topic("joint_state").next()
    goal = model.ik(at, state.position)
    await arm.topic("joint_target").publish({"joint_names": model.names, "points": [
        {"positions": goal, "time_from_start": move_s}]})
    await world.wait(move_s)
```

A program calls `await lib.tabletop.reach(at)`. Nothing needs registering: the signature and docstring are the contract, picked up on the next run.

### Browse it

`/lib` and the agent's `lib` tool inspect source files progressively without starting Python:

```text
/lib                      # top-level modules and where each comes from
/lib images               # a module's docstring and public function names
/lib images.camera_frame  # one function's signature and docstring
```

## Ask a model mid-program

When a saved routine needs a visual check — *is the mug upright, did the drawer close?* — it can call `subagent` without handing control back to the main agent:

```python
# .kinex/lib/judge.py
"""Visual checks a model makes inside a program."""
from kinex import subagent
from kinex.lib import images

async def upright(camera: str = "camera_wrist") -> bool:
    """Whether the mug in the camera's view stands upright."""
    image, _ = await images.camera_frame(camera)
    reply = await subagent("Is the mug upright? Answer yes or no.", show={"view": image})
    answer = reply.strip().lower()
    if answer not in ("yes", "no"):
        raise ValueError(f"unusable reply: {reply!r}")
    return answer == "yes"
```

- **Isolated call.** The subagent sees only the instruction and `show`, with no tools and no memory of other calls. State the exact output format and validate the reply before acting.
- **Call at rest.** The program awaits the reply while a real robot or realtime simulator keeps running, so query when actuators are stationary.
- **Model selection.** Calls use the session's model with thinking off. Choose another for every call with [`/subagent`](/docs/slash-commands/#agent-and-sessions), or for one call with `model="provider/model"` and `thinking=...`. Available in standalone Kinex.

## Read a program as a flow chart

`/visualize` renders any program or library function as a static, self-contained HTML flow chart under `.kinex/flow/`:

```text
/visualize .kinex/programs/pick_place.py     # a whole program
/visualize tabletop.grasp                    # one library function
```

Device calls, world waits, `asyncio.gather` branches, `subagent` checks and function calls appear as clickable nodes linked to their source lines — derived from AST inspection alone, without touching any device.
