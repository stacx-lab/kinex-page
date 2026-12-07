---
title: Python API
description: What a program imports from kinex — device, world, the function library, values and errors.
group: Reference
order: 40
sources: ["docs/communication.md", "docs/tools-and-skills.md", "packages/core/README.md", "packages/core/assets/python/kinex/__init__.py", "packages/core/assets/python/kinex/device.py", "packages/core/assets/python/kinex/world.py", "packages/core/assets/python/kinex/communication.py", "packages/core/assets/python/kinex/values.py", "packages/core/assets/python/kinex/lib/*.py", "packages/setup/assets/lib/calibration/*.py"]
---

[Programs](/docs/architecture/#execution-layer) and [library functions](/docs/programs/) import everything from `kinex`. Browse live docstrings and workspace additions any time with `/lib`.

```python
from kinex import args, device, finish, lib, plain, pose, robot, seconds, subagent, world
```

## Program

| Call | Does |
| --- | --- |
| `args()` | Arguments passed to this `exec` run as a dict |
| `finish(result=None, file=None)` | End the program with JSON-ready `result` data and optional image message(s) or path(s) in `file` |
| `await subagent(instruction, *, show=None)` | Ask a stateless vision/text model for a judgment on named items in `show` and return its reply string. `model` and `thinking` override the `/subagent` choice; `timeout_s` defaults to 60. |
| `robot()` | Parsed `.kinex/workspace.yaml` manifest (`identity` and `safety.keep_out_zones`) |

`finish` is the only way a program returns structured output; ending without it returns `null`. Printed text comes back in the result's `output`, trimmed to its last 16,384 characters. Images belong in `file`, never inside `result`.

### How a program runs

- **A warm runtime, a clean scope each time.** One Python runtime stays up per workspace and ROS domain, with libraries, ROS clients and the [frame tree](/docs/real-sim-alignment/#space-one-frame-tree) ready. It runs one program at a time; each `exec` attaches an isolated scope, and its subscriptions close when it ends.
- **One approval per program.** A single approval covers everything a program reads and commands, with a 120-second default `timeout_s`. See [Permissions](/docs/workspace/#permissions).
- **Failure stops the robot.** If a program fails, times out or is cancelled, Kinex stops every actuator it commanded: arms hold posture, bases halt and grippers keep holding what they grasped. A program that succeeds leaves motion running, so one that must end at rest calls the device's `stop`.
- **`/stop` always works.** Stopping a device needs no approval and cancels any running program that was commanding it.
- **Lifecycle stays with you.** A program can't load or unload devices, and it can't start a recording.

## Devices

`device(name)` returns a handle to a configured device; `.profile` and `.describe()` work even when the device is unloaded.

| Member | Returns |
| --- | --- |
| `d = device(name)` | Handle for device `name` (for example `device("arm")`) |
| `d.profile` | Parsed `profile.yaml` dict with resolved URDF kinematics, frames and calibration |
| `d.describe()` | Device `description` and every declared operation with its full ROS interface |
| `d.topic(name, *, depth=None)` | `Topic` handle for declared topic `name` (optional queue `depth` in `1..1024`) |
| `d.service(name)` | `Service` handle for declared service `name` |
| `d.action(name)` | `Action` handle for declared action `name` |

### Topics, services and actions

| Call | Does |
| --- | --- |
| `await topic.next(timeout_s=None)` | Next message on an output topic, waiting up to the operation's `timeout_s` (10 s if it declares none). Returns retained `transient_local` state on paused worlds and never advances world time. |
| `topic.latest` | Most recently received message on the subscription, or `None` |
| `async for msg in topic:` | Iterate incoming messages until you `break`; there is no timeout |
| `await topic.publish(message)` | Publish a ROS message or field dict to an input topic |
| `await service(**fields, timeout_s=None)` | Call a service with its request fields and return its response (or the decoded JSON payload for `custom_interfaces/srv/Json`); `timeout_s` is reserved for the call's own timeout |
| `goal = action(goal=None, **fields)` | Send a goal, given as a message, a dict or its fields, immediately without advancing world time and return a `Goal` |
| `await goal` | Wait on world time until `goal` finishes and return its result, or raise `RPCError` |
| `await goal.cancel()` | Cancel an executing goal |
| `endpoint.describe()` | Operation declaration and ROS message, service or action fields |

A `Goal` exposes `goal.status` (`sending`, `executing`, `succeeded`, `canceled`, `aborted` or `rejected`), `goal.feedback` and `goal.result`. Send goals to multiple devices first and `await asyncio.gather(g1, g2)` to run motions concurrently; standalone scripts outside `exec` can open their own ROS scope with `async with kinex.communication.communication(catalog, domain_id=0):`.

## World time

Every program advances and measures workflow timing through `world`, whether running against physical hardware, a realtime simulator or a stepped simulator.

| Call | Does |
| --- | --- |
| `await world.now()` | Return `Now(time_s, used_s, max_s)` in world seconds (`used_s` and `max_s` are `None` when unbounded) |
| `await world.wait(seconds)` | Advance or wait `seconds` of world time and return the `time_s` reached (`wait(0)` is an observation barrier) |
| `async for t in world.rate(hz):` | Tick `hz` times per world second; stepped simulators pause while the loop body executes |

## Values

Kinex converts automatically between Python math types, JSON records and ROS 2 wire messages at operation boundaries.

| Value | In a program | Written down | On the wire |
| --- | --- | --- | --- |
| Vector | NumPy array | List of numbers | Declared ROS numeric array, `Point`, `Vector3` or `Quaternion` |
| Pose | SciPy `RigidTransform` | `[x, y, z, qx, qy, qz, qw]` | `geometry_msgs/Pose` or `Transform` |
| Time | Float world seconds | Seconds | `builtin_interfaces/Time` or `Duration` |
| Frame | `device:frame` or `device/frame` | Same string | `header.frame_id` |

| Helper | Does |
| --- | --- |
| `pose(value)` | Build a `RigidTransform` from `[x, y, z, qx, qy, qz, qw]`, batches of rows or a ROS pose/transform; compose with `*` |
| `seconds(value)` | Extract float seconds from a number, ROS `Time`/`Duration` or stamped message |
| `plain(value)` | Convert messages, poses, arrays and timestamps into JSON-serializable dicts and lists |

## Function library

### `lib.frames`

| Function | Returns |
| --- | --- |
| `await lookup_transform(target, source)` | `RigidTransform` of `source` in `target` (`T * p` or `T.apply(points)` expresses poses/points in `target`). Optional `stamp`, and `timeout_s` (default 5, at most 30). |

### `lib.images`

| Function | Returns |
| --- | --- |
| `await camera_frame(camera, eye=None)` | `(image, depth)` from the same capture; `depth` is `None` on cameras without one. A stereo camera needs `eye="left"` or `"right"`; `timeout_s` defaults to the image operation's. |
| `await stereo_frame(camera, timeout_s=None)` | Left and right images from a stereo `rgb` camera, each with its own stamp |
| `image_array(image)` | NumPy array of pixels: `H×W×3` `uint8` RGB or `H×W` depth |
| `save_image(image)` | Path to a temporary PNG suitable for model services or `finish(file=...)` |
| `await camera_geometry(camera)` | `CameraGeometry` with `await geometry.unproject(pixels, stream="color")` and `await geometry.project(points, stream="color")` |

### `lib.kinematics`

| Function | Returns |
| --- | --- |
| `joint_model(device)` | Kinematic model built from the device's URDF (`model.names`, `model.joints`, `model.tips`) |
| `model.fk(positions, link=None)` | `RigidTransform` of `link` (default tip) in `<device>/base` |
| `model.ik(target, seed, link=None, **options)` | Joint vector near `seed` reaching `target` (supports `free_axis=[x, y, z]` and `position_only=True`) |

`model.ik` searches near `seed` and never returns a distant posture. When no nearby solution exists, it raises `IKError` (a `ValueError`) whose `details["reason"]` is `posture_change`, `out_of_reach` or `not_found`. A `posture_change` means the target is reachable only by swinging the whole arm through the workspace, which can drop a held object or sweep the table: prefer an approach near the current posture, such as another yaw, a `free_axis` or another grasp. The error message names the distant posture and how long the swing would take, so moving there is the agent's decision, never a program's.

### `lib.motion`

| Function | Returns |
| --- | --- |
| `trajectory(joints, start, target, period_s)` | Time-parameterized rest-to-rest joint plan (`plan.actions` and `plan.duration_s`). Optional `fraction=1.0`, `max_velocity`, `max_acceleration`, `check_limits=True` and `start_tolerance=0`. |
| `cartesian(model, start, poses, period_s)` | Straight-line Cartesian path solved by seeded IK at each waypoint, returned as the same plan as `trajectory`. Waypoints are at most `max_step_m=0.005` and `max_step_rad=0.05` apart; `fraction`, the velocity limits, `link` and IK options such as `free_axis` pass through. Raises `IKError` with `details["waypoint"]` when a waypoint has no nearby solution, or with reason `discontinuity` when a joint would jump more than `max_joint_step_rad` (0.2). |
| `planning_limits(joints)` | Velocity and acceleration bounds used by trajectory generation, or your own `max_velocity` and `max_acceleration`: 1 rad/s and 3 rad/s² (0.1 m/s and 0.3 m/s² for prismatic joints) by default, capped by each joint's own limits |

Motion helpers only compute plans; your program publishes or sends the plan to the device, waits on `world` and verifies arrival.

### `lib.calibration`

`calibration.start(procedure, **roles)` and `calibration.resume(run)` open a run directory under `.kinex/calib/<run>/`, where `await run.sample(...)` logs timestamped observations. Each solver returns a result with `computation` (`succeeded` or `failed`), `quality` (`passed`, `warning` or `failed`) and a `proposed` profile patch that the agent applies with `profile_write`; solvers never write profiles.

| Module | Functions | Solves |
| --- | --- | --- |
| `lib.calibration.camera` | `observations`, `intrinsics`, `extrinsics`, `stereo_extrinsics`, `eye_to_eye` | Pinhole/fisheye intrinsics, eye-in-hand and eye-to-hand extrinsics and stereo baselines |
| `lib.calibration.rigid` | `fit_mount`, `fit_dual` | Rigid base mounts and dual-arm inter-base transforms from 3D point correspondences |
| `lib.calibration.tcp` | `fit` | Tool center point translation from multi-orientation pivot samples |
| `lib.calibration.sensor` | `bias` | Static IMU accelerometer/gyroscope and force-torque zero-load bias |
| `lib.calibration.base` | `verify` | Task-chosen checks of a mobile base's motion against references and tolerances; proposes nothing |

## Errors

| Exception | Raised when |
| --- | --- |
| `kinex.OperationError` | A service or `world.wait` replies with `success` false (carries `operation`, `interface`, `response` and `details`). It is an `RPCError` with code `operation_rejected`. |
| `kinex.RPCError` | Host RPC or action goal fails (`code` such as `goal_rejected`, `goal_aborted`, `goal_canceled`, `operation_unavailable`, `devices_not_ready`, `world_unavailable`, `subagent_unavailable` or `subagent_failed`) |
| `lib.kinematics.IKError` | `model.ik` or `lib.motion.cartesian` finds no valid posture near the seed |
| `TimeoutError` | A topic read, service request, action send or `tf2` lookup exceeds its timeout, or a `publish` finds no subscriber in time |

Any uncaught exception terminates the program as a failure and triggers `stop` on every device the program commanded.
