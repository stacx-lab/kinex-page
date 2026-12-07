---
title: Integrate ROS 2 packages as devices
description: Connect a ROS 2 package such as MoveIt 2 or Nav2 as a device, so programs call its services and actions while it talks to the robot directly.
group: Guides
order: 35
label: Integrate ROS 2 packages
sources: ["docs/communication.md", "docs/devices.md", "docs/setup.md", "packages/core/assets/builtin/device/templates/other/DEVICE.md", "packages/core/assets/builtin/device/templates/joint/DEVICE.md", "packages/core/assets/builtin/skill/setup-device/SKILL.md"]
---

A ROS 2 package such as a motion planner, a navigation stack or a vendor driver becomes a device the same way a [neural model](/docs/models/) does. Its services, actions and topics are declared as the device's operations, programs call them like any other device, and the package keeps talking to the robot directly over ROS 2. You don't write any of this by hand: tell the agent what is running and what it is for, and it sets up the device.

## Borrow or wrap

| | Borrow a running stack | Wrap it in a node Kinex runs |
| --- | --- | --- |
| **Profile** | `runtime.nodes: []` | `runtime.nodes: [{ entry: node.py, factory: create }]` |
| **Started by** | You: a launch file, a service manager or a simulator | Kinex, on `/load` |
| **On `/unload`** | Keeps running; Kinex only lets go of it | Stops with the device |
| **Operations** | The package's own services, actions and topics | Whatever the node serves, such as one simple `Json` operation |

Borrowing is the usual choice for a package that already runs with your robot. On `/load`, Kinex waits until every declared endpoint is up, and it never stops a borrowed process. Several devices can share one external node, each declaring the operations it uses. Wrap the package when Kinex should own its lifecycle, or when programs need a simpler contract than the package's own messages.

## Example: MoveIt 2

[MoveIt 2](https://moveit.picknik.ai) plans collision-free motion for an arm. Its `move_group` node already reads the robot's joint states and planning scene over ROS 2, so the device only has to expose its planning services. Tell the agent what you have:

> MoveIt 2 is already running for my arm, with planning group `arm` and tip link `tool0`. Add it as a device so programs can plan collision-free paths.

The agent then does three things.

### 1. Add MoveIt's message types

MoveIt's requests use `moveit_msgs`, which [Kinex Python](/docs/workspace/#kinex-python) doesn't include, and `moveit_msgs` in turn needs `octomap_msgs` and `object_recognition_msgs`. The agent puts the sources of all three in one directory and adds it to `.kinex/kinex.json`; Kinex Python builds them the next time it is used:

```json
{ "python": { "provider": "ros-jazzy", "interfaces": ["../vendor/ros"] } }
```

Paths resolve relative to `.kinex/`, and every interface package under a listed directory is built.

### 2. Write the profile

The agent finds `move_group`'s endpoints in the running graph and writes a device of type `other`, since a planner fits no builtin type:

```yaml
# .kinex/devices/moveit/profile.yaml
name: moveit
type: other
loaded: false
description: >-
  MoveIt 2 move_group for the arm, planning group "arm" and tip link "tool0".
  It only plans; the arm device executes.
runtime:
  nodes: []                  # move_group runs from your own launch file; Kinex borrows it
operations:
  cartesian_path:
    description: >-
      Straight-line path for link_name through waypoints in header.frame_id,
      checked against the planning scene. Returns solution, a RobotTrajectory,
      and fraction, the share of the path achieved.
    transport: service
    direction: input
    endpoint: /compute_cartesian_path
    type: moveit_msgs/srv/GetCartesianPath
    timeout_s: 30
  plan:
    description: Collision-free plan to the goal constraints of a MotionPlanRequest.
    transport: service
    direction: input
    endpoint: /plan_kinematic_path
    type: moveit_msgs/srv/GetMotionPlan
    timeout_s: 30
```

The device only plans, so it declares no `stop`: the arm device executes the motion and stops it. MoveIt's FK and IK services can go on the arm device itself, as its optional `fk` and `ik` operations.

### 3. Load and verify

```text
/load moveit
```

Loading waits until both services can be reached, and fails clearly if `move_group` isn't running. The agent then calls each operation once to check it, as for any new device.

## Use it from a program

> Move the gripper 10 cm straight down, without hitting anything.

The agent plans with MoveIt and executes with the arm, in one program it writes and runs with `exec`:

```python
# written by the agent, run with exec
import asyncio
from kinex import device, finish, lib, pose, seconds, world

async def main():
    moveit, arm = device("moveit"), device("arm")
    tip = await lib.frames.lookup_transform("arm:base", "arm:tool0")
    below = pose([0, 0, -0.10, 0, 0, 0, 1]) * tip         # 10 cm down, same orientation
    plan = await moveit.service("cartesian_path")(
        header={"frame_id": "base_link"}, start_state={"is_diff": True},
        group_name="arm", link_name="tool0", waypoints=[below],
        max_step=0.01, avoid_collisions=True)
    if plan.fraction < 1.0:
        finish({"moved": False, "fraction": plan.fraction})  # never move part-way
    path = plan.solution.joint_trajectory
    await arm.topic("joint_target").publish(path)
    await world.wait(seconds(path.points[-1].time_from_start) + 0.2)
    state = await arm.topic("joint_state").next()
    finish({"moved": True, "joints": list(state.position)})

asyncio.run(main())
```

- **MoveIt plans, the arm moves.** The trajectory goes to the arm's `joint_target`, so the motion stays with the arm device: `/stop arm` halts it, and a failed program stops it.
- **No partial moves.** When MoveIt achieves only part of the path, the program returns without moving, and the agent decides what to try next.
- **One set of frames.** MoveIt and the arm device share the arm's URDF, whose base link `base_link` Kinex publishes as `arm:base`. A pose looked up in `arm:base` is therefore a waypoint in `base_link`, and Kinex converts it to the `geometry_msgs/Pose` MoveIt expects.

## Other packages

| Package | Operations to declare | Notes |
| --- | --- | --- |
| [Nav2](https://docs.nav2.org) | `navigate_to_pose`, a `nav2_msgs/action/NavigateToPose` action | Borrowed next to the `locomotion` base, which keeps `velocity` and `stop`. Add `nav2_msgs` to `python.interfaces`. |
| ros2_control | A `control_msgs/action/FollowJointTrajectory` action | Declared on the `joint` device itself. See [Profiles & ROS interfaces](/docs/profiles/). |
| A vendor driver | Its topics and services | Adapted by the reference `node.py` of the device's type. See [Real robots](/docs/real-robots/). |
