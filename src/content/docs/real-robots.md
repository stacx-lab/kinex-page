---
title: Connect a real robot
description: Describe your hardware and task with /onboarding; Kinex writes the device profiles and nodes, brings the hardware up and calibrates what the task needs.
group: Get started
order: 30
label: Real robots
sources: ["README.md", "docs/setup.md", "packages/setup/README.md", "packages/setup/src/workflows/onboarding.txt", "packages/core/src/workflows/register.txt", "packages/core/assets/builtin/skill/setup-device/SKILL.md"]
---

On physical hardware, the agent builds and verifies its own ROS 2 interface from what you describe. It writes a [device](/docs/devices/) profile and adapter node for each component, brings them up and calibrates only the transforms and parameters your task actually uses.

Kinex supports single and dual arms, dexterous hands, wheeled mobile manipulators, quadrupeds and humanoids. Install Kinex first ([Install](/docs/#install)).

<div class="caveat">
<p class="caveat-title">You are responsible for safe operation</p>
<p>Supervise the robot whenever it can move, keep a hardware emergency stop within reach and check motion limits before running a task. <code>/stop</code> does not replace an emergency stop.</p>
</div>

## 1. Open a workspace

```sh
mkdir robot-workspace && cd robot-workspace
kinex
```

Connect a model provider with `/login` and choose a model with `/model` if you haven't yet.

## 2. Onboard the robot

Describe your hardware, how each part connects and what you want to do:

```text
/onboarding Set up my robot arm, gripper and overhead camera to pick objects from the table.
```

Share any vendor SDKs, ROS packages, manuals or URDFs you have; the agent inspects existing files, asks only for missing facts and proceeds device by device:

1. selects the workspace's ROS 2 distribution (`ros-jazzy` or `ros-humble`) and sets up the `world` clock device;
2. writes each device's `profile.yaml` and node, leaving unmeasured physical facts explicitly marked `"???"` rather than guessing;
3. loads each device, verifies its outputs and `stop` service, and records which calibrations the task needs.

See [Onboarding & calibration](/docs/onboarding/) for how interviews and plans work.

## 3. Calibrate what the task needs

```text
/calibrate camera-to-arm transform for picking
```

The agent selects the matching calibration skill, guides sample collection at rest, archives raw observations and solver quality receipts under `.kinex/calib/` and writes validated values into `profile.yaml`. Bare `/calibrate` resumes the active calibration plan.

## 4. Give it a task

```text
/devices          # list workspace devices and load state
/ping all         # check live readiness without starting nodes
```

Describe the task in plain language. While the agent works:

| Command | Effect |
| --- | --- |
| `/stop [device]` | Cancel the agent's turn, cancel running programs and stop actuators immediately |
| `/load <device>`, `/unload <device>` | Connect or release a device |
| `/unregister <device>` | After confirmation, unload a device and remove its profile, node and local files |

## Robots that already run ROS 2

A robot with an existing ROS 2 stack needs minimal wrapping — start your stack first, then run `/onboarding`:

- **Reuses your drivers.** Profiles either point straight at topics, services and actions your stack already serves (`nodes: []`) or run a thin adapter node; unloading never stops your external stack.
- **Matches your setup.** Onboarding records your ROS distribution in `.kinex/kinex.json` and joins your robot's `ROS_DOMAIN_ID`.
- **Builds custom messages.** Custom interface packages listed in `python.interfaces` are built into [Kinex Python](/docs/workspace/#kinex-python) without touching your system ROS installation.

## Adding a device later

Describe what changed in conversation, or register a device or model directly:

```text
/register rgbd
/register sam3 on cuda:0
```

`/register` prepares the device's environment and writes `profile.yaml` without touching hardware; run `/load <device>` when ready to connect.
