---
title: Connect a real robot
description: Describe your hardware and task with /onboarding; Kinex writes the device profiles and nodes, brings the hardware up and calibrates what the task needs.
group: Get started
order: 30
label: Real robots
sources: ["README.md", "docs/setup.md", "packages/setup/README.md", "packages/setup/src/workflows/onboarding.txt", "packages/core/src/workflows/register.txt", "packages/core/assets/builtin/skill/setup-device/SKILL.md"]
---

Tell the agent what your robot is and what it should do: it connects each part as a [device](/docs/architecture/#device-layer) and prepares only what the task needs, on anything from a single arm to a humanoid. [Install Kinex](/docs/#install) first.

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

Describe the hardware, how it connects, the task and where its files are:

```text
/onboarding Set up my arm, gripper and camera to pick objects. SDK and URDF are in ~/arm-sdk.
```

The agent then works through the robot on its own and stops only to ask for what it can't find:

- **Reads what is there.** It inspects the workspace and the SDKs, ROS packages, manuals and URDFs you pointed to, then asks for missing facts in one batch, such as the ROS 2 distribution or whether each arm takes joint or pose targets.
- **Plans for the task.** It lays out the robot's devices, frames and mounts, and a setup plan holding only what this task depends on.
- **Builds each device.** It installs the vendor SDK, writes the device's `profile.yaml` and ROS 2 node, adds a `world` clock for motion timing and marks unmeasured facts `???` instead of guessing.
- **Verifies it live.** It loads each device and checks its readings, its rejection of bad inputs and its `stop`.

See [Onboard & calibrate](/docs/onboarding/) for how interviews and plans work.

## 3. Calibrate what the task needs

Name what to calibrate:

```text
/calibrate camera-to-arm transform for picking
```

- **Measures only the gaps.** Factory and URDF values are used as they are; the agent collects samples only for facts the task still lacks.
- **Keeps the evidence.** Raw samples and solver results are archived under `.kinex/calib/`, and validated values are written to `profile.yaml`.
- **Picks up where it left off.** A bare `/calibrate` resumes the active calibration plan.

## 4. Give it a task

Check that the devices are live, then describe the task in plain language:

```text
/devices          # list workspace devices and load state
/ping all         # check live readiness without starting nodes
```

| While it works | Effect |
| --- | --- |
| `/stop [device]` | Cancel the agent's turn and running programs, and stop actuators immediately |
| `/unload <device>` | Release a device |
| `/load <device>` | Connect it again |

## Robots that already run ROS 2

Start your stack first, then run `/onboarding`:

- **Reuses your drivers.** Profiles either point straight at topics, services and actions your stack already serves (`nodes: []`) or run a thin adapter node; unloading never stops your external stack.
- **Matches your setup.** Onboarding records your ROS distribution in `.kinex/kinex.json` and joins your robot's `ROS_DOMAIN_ID`.
- **Builds custom messages.** Custom interface packages listed in `python.interfaces` are built into [Kinex Python](/docs/workspace/#kinex-python) without touching your system ROS installation.

## Change the hardware later

Describe what changed in conversation, or use the device commands:

| Command | Effect |
| --- | --- |
| `/register <type>` | Prepare a new device and its `profile.yaml` without touching hardware |
| `/load <device>` | Connect it once the hardware is ready |
| `/unregister <device>` | Unload a device and delete its profile, node and files, after confirmation |
