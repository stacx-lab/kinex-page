---
title: Graph
description: How the agent acts — at each step it submits a graph, a Python asyncio program run with exec that wires device operations and library functions into perception and control.
group: Concepts
order: 30
sources: ["docs/architecture.md", "docs/tools-and-skills.md", "docs/communication.md", "packages/core/README.md", "packages/core/src/tool/exec.txt", "packages/core/src/tool/lib.txt", "packages/core/src/tool/registry.ts", "packages/core/src/context/robotics.txt", "packages/core/assets/python/kinex/__init__.py"]
---

Kinex has no fixed menu of motion commands and no controller written up front. For each step of a task, the agent submits a **graph**: an `asyncio` Python program it writes and runs with the `exec` tool. The program wires [device](/docs/devices/) operations and library functions together, then returns a JSON result and images so control stays interactive. A sequence that works can be kept as a [program](/docs/programs/) and run again without the model.

You rarely write these programs yourself. This page explains what the agent is doing when it runs one, and what Kinex guarantees while it runs.

## A program

This one moves an arm to a joint target and reports how close it got:

```python
import asyncio
import numpy as np
from kinex import args, device, finish, lib, world

async def main():
    target = args()["target"]
    arm = device("arm")
    model = lib.kinematics.joint_model("arm")

    state = await arm.topic("joint_state").next()                          # observe
    plan = lib.motion.trajectory(model.joints, state.position, target,     # compute
                                 period_s=0.02)
    step = plan.duration_s / len(plan.actions)
    await arm.topic("joint_target").publish({"joint_names": model.names, "points": [
        {"positions": q, "time_from_start": (i + 1) * step}                # command
        for i, q in enumerate(plan.actions)]})
    await world.wait(plan.duration_s + 0.2)                                # wait

    reached = await arm.topic("joint_state").next()                        # verify
    error = float(np.abs(np.asarray(reached.position) - target).max())
    image, _ = await lib.images.camera_frame("camera_wrist")
    finish({"max_error_rad": error}, file=[image])                         # report

asyncio.run(main())
```

Every program follows the same shape:

1. **Observe.** `topic.next()` reads the next message of an output topic.
2. **Compute.** `kinex.lib` and ordinary Python do the planning; NumPy, SciPy and OpenCV are installed.
3. **Command.** `topic.publish` sends to a topic, `service` calls a service and `action` sends a goal.
4. **Wait.** `world.wait` lets world time pass. In a stepped simulation, waiting is the only thing that advances it.
5. **Verify.** A sent command is not an arrival. The program reads fresh feedback and checks it.
6. **Report.** `finish` ends the program with a small JSON result and the images the agent needs to see.

The agent chooses the boundary of each `exec`: it ends a program wherever the next move depends on something it has to see for itself.

## What a program works with

| Name | Purpose |
| --- | --- |
| `device(name)` | Reach a loaded device's `.topic()`, `.service()` and `.action()` operations, or read `.profile` and `.describe()` |
| `world` | Pace control on the workspace clock: `await world.now()`, `await world.wait(seconds)` and `async for t in world.rate(hz)` |
| `lib` | The [function library](/docs/programs/#the-function-library): `lib.frames`, `lib.images`, `lib.kinematics`, `lib.motion` and `lib.calibration`, plus `.kinex/lib/` |
| `subagent` | Ask a model for a judgment in the middle of a program, such as *"is the mug upright?"* |
| `args`, `finish` | The program's arguments, and its only way to return |

Kinex converts automatically between ROS messages and NumPy arrays, SciPy `RigidTransform` poses and seconds. The [Python API](/docs/python-api/) lists every call.

### Motions that take time

Devices that serve ROS 2 actions accept a goal at once and run it as world time passes. Awaiting the goals runs them concurrently:

```python
left = device("left_arm").action("move")(pose=left_pose, profile="approach")
right = device("right_arm").action("move")(pose=right_pose)
await asyncio.gather(left, right)
print(left.status, right.status)       # succeeded, canceled or aborted
```

- **Parallel execution.** Both arms move at the same time; `goal.feedback`, `goal.result` and `await goal.cancel()` stay available on each handle.
- **World pacing.** Programs always wait through `world` or by awaiting goals — never `asyncio.sleep`, which counts wall time (see [The world device owns time](/docs/architecture/#the-world-device-owns-time)).

## What Kinex guarantees

- **A warm runtime, a clean scope each time.** One Python runtime stays up per workspace with libraries, ROS clients and 120 seconds of `tf2` history ready. Each `exec` attaches an isolated scope: cameras subscribe lazily on read, `.kinex/lib/` reloads from disk, and subscriptions close when the run ends.
- **One approval per program.** A single approval covers everything a program reads and commands, with a 120-second default `timeout_s`. See [Permissions](/docs/workspace/#permissions).
- **Failure stops the robot.** If a program fails, times out or is cancelled, Kinex stops every actuator it commanded — arms hold posture, bases halt and grippers keep holding what they grasped. A program that succeeds leaves motion running, so one that must end at rest calls the device's `stop`.
- **`/stop` always works.** Stopping a device needs no approval and cancels any running program that was commanding it.
- **Lifecycle stays with you.** A program can't load or unload devices, and it can't start a recording.

Approvals are a safeguard, not a sandbox. Keep a hardware emergency stop within reach.

## The agent's tools

| Tool | Does |
| --- | --- |
| `exec` | Run a program, given as inline source or as a saved file |
| `lib` | Browse the function library: modules, then functions, then a signature and docstring |
| `device`, `devices` | Call one device operation directly, or several at once; load and unload devices |
| `device_stop` | Stop one device or all of them. Never needs approval. |
| `profile_write` | Validate and save device and workspace facts |
| `skill` | Load a [skill's](/docs/skills/) instructions |
| `setup_plan` | Track what [onboarding and calibration](/docs/onboarding/) still owe the current task |
| `record` | Start and stop [recordings](/docs/recording/), when started with `--enable-recording` |
| `question` | Ask you for a missing fact or a choice |

The agent also keeps its coding tools: `read`, `write`, `edit`, `bash`, `grep`, `find` and `ls`.

## From one-off to reusable

A program that worked is worth keeping. Saved under `.kinex/programs/`, it runs again with `/exec`, without the agent. Functions that several programs share move into `.kinex/lib/`. See [Compose programs & tools](/docs/programs/).
