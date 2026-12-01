---
title: Workspace and configuration
description: What lives in .kinex/, workspace and profile schemas, custom ROS interfaces, Kinex Python and permissions.
group: Reference
order: 40
label: Workspace & configuration
sources: ["docs/overview.md", "docs/communication.md", "docs/agent-integration.md", "packages/core/src/device/profile/schema.ts", "packages/core/src/device/profile/common.ts", "packages/core/assets/ros/custom_interfaces", "packages/core/src/config/config.ts", "packages/core/src/permission/index.ts", "packages/core/src/python/ros-project.txt", "src/integration/interaction.ts"]
---

A Kinex workspace is a `.kinex/` folder holding one robot's devices, calibration, programs, skills and run records. Start `kinex` in the directory containing `.kinex/` or in any subdirectory below it.

## Layout

```text
robot-workspace/
└── .kinex/
    ├── workspace.yaml          # robot identity and safety keep-out zones
    ├── kinex.json              # settings: Python provider, permissions and recording
    ├── devices/<name>/         # one folder per device
    │   ├── profile.yaml        #   type, operations, frames and calibrated facts
    │   ├── node.py             #   managed ROS 2 node, when Kinex owns it
    │   └── arm.urdf            #   kinematic tree for joint and gripper devices
    ├── programs/               # saved programs, run with /exec
    ├── lib/                    # workspace modules in kinex.lib
    ├── skills/<name>/SKILL.md  # workspace skills
    ├── device/                 # workspace device guides for setup-device
    ├── tools/                  # subagent tool wrappers for pi-subagents
    ├── setup/plan.json         # onboarding and calibration plan
    ├── calib/<run>/            # calibration samples and solver receipts
    ├── self-improve/           # /code-as-skill and /code-as-policy runs and versions
    ├── recordings/             # recorded runs (.mp4 video and Zstd MCAP rosbag2)
    ├── flow/                   # HTML flow charts written by /visualize
    └── python/                 # workspace Kinex Python environment
```

Folders appear on demand; an empty directory is a valid starting point. Conversation transcripts live outside the workspace under `~/.local/share/kinex/`.

### Where Kinex looks

The nearest `.kinex/` at or above the working directory defines the active robot and its `devices/`. Reusable `lib/`, `skills/` and `device/` entries resolve nearest-first across four roots:

1. the workspace's `.kinex/`;
2. `.kinex/` folders in parent directories above it;
3. `~/.config/kinex/` (`KINEX_CONFIG_DIR`) for user-wide defaults;
4. built-in assets shipped with Kinex.

The first match for a name wins, so a workspace file cleanly overrides a built-in skill or library module.

## Workspace manifest

`.kinex/workspace.yaml` stores whole-robot identity and workspace-wide safety bounds, read in Python with `robot()`. Individual devices are discovered from `.kinex/devices/*/profile.yaml`, not listed here.

```yaml
identity:
  id: tabletop-franka
  name: Franka Tabletop Cell
  kind: arm                   # arm | mobile | quadruped | humanoid | other
  model: Franka Research 3
  source: user
safety:
  source: calibration
  keep_out_zones:
    - min: [-0.8, -0.8, -0.05]
      max: [0.8, 0.8, 0.0]    # table surface AABB in metres
```

- **`identity`.** Declares `id`, `name`, `kind` (`arm`, `mobile`, `quadruped`, `humanoid` or `other`) and `model` (`"???"` until known).
- **`safety.keep_out_zones`.** Axis-aligned `{ min: [x, y, z], max: [x, y, z] }` boxes in metres checked during planning and onboarding.
- **`source`.** Provenance tag (`user`, `calibration`, `introspected`, `default` or `unknown`) tracked per section.

## Device profiles

Each `.kinex/devices/<name>/profile.yaml` validates against a strict schema for one of the [11 device types](/docs/devices/) (`joint`, `gripper`, `suction`, `locomotion`, `rgb`, `rgbd`, `imu`, `force_torque`, `model`, `world` or `other`).

| Field | Holds |
| --- | --- |
| `name`, `type`, `description` | Device identifier, schema discriminator and capability summary |
| `loaded` | Whether `/load all` and session startup connect this device (`true` by default) |
| `source`, `calibrated_at`, `method` | Provenance (`unknown`, `factory`, `hand_eye`, `tcp_pivot`, `checkerboard`, `charuco`, ...) and timestamp |
| `runtime` | Optional managed ROS 2 runtime (`domain_id` and `nodes` commands, or `nodes: []` for external stacks) |
| `operations` | Named `topic`, `service` and `action` endpoints with `direction`, ROS `type` and optional QoS |
| `frames` | Local `tf2` frames (`parent` as `device:frame` or `null`, `translation_m` and unit `rotation_xyzw`) |

Any unmeasured physical value or transform component is written explicitly as `"???"`. Kinex refuses to publish `"???"` transforms to `tf2` until [calibration](/docs/onboarding/#calibration) replaces them with numbers.

## Custom ROS interfaces

Kinex builds `custom_interfaces` into every ROS Kinex Python environment alongside standard ROS 2 message packages.

| Interface | Fields (`request --- response --- feedback`) | Used for |
| --- | --- | --- |
| `custom_interfaces/srv/Json` | `string request --- bool success, string message, string response` | Model services and structured device queries (automatically JSON-encoded by `device.service()`) |
| `custom_interfaces/action/Json` | `string request --- bool success, string message, string response --- string feedback` | Long-running goals with structured JSON arguments and feedback (`device.action()`) |
| `custom_interfaces/srv/Now` | `--- float64 time_s, float64 used_s, float64 max_s` | World clock and episode time budget (`await world.now()`) |
| `custom_interfaces/srv/Wait` | `float64 seconds --- bool success, string message, float64 time_s, unique_identifier_msgs/UUID[] ended` | Stepping or waiting on world time and active goals (`await world.wait()`) |

## Settings

Settings live in `.kinex/kinex.json` for one workspace and `~/.config/kinex/kinex.json` globally; workspace keys override global ones.

```json
{
  "python": { "provider": "ros-jazzy", "interfaces": ["../vendor/my_robot_msgs"] },
  "permission": { "device_read": "allow" },
  "record": { "max_mb": 8192 }
}
```

| Setting | Meaning | Default |
| --- | --- | --- |
| `python.provider` | Kinex Python environment to build: `ros-jazzy`, `ros-humble` or `uv` | `ros-jazzy` |
| `python.interfaces` | Source directories of extra ROS interface packages to build with `colcon`, relative to `.kinex/` | none |
| `permission.<name>` | `allow`, `ask` or `deny` for one [permission](#permissions) | see below |
| `record.max_mb` | Maximum size in MB before a [recording](/docs/recording/) stops automatically | `4096` |

## Kinex Python

Programs, library modules, managed device nodes and recording all run in one isolated Python 3.12 environment per workspace under `.kinex/python/`. Kinex never mutates your shell environment or requires a system ROS installation.

| `python.provider` | Environment |
| --- | --- |
| `ros-jazzy` (default) | ROS 2 Jazzy from RoboStack, managed with [Pixi](https://pixi.sh) on Linux x86-64 |
| `ros-humble` | ROS 2 Humble from RoboStack, managed with Pixi on Linux x86-64 |
| `uv` | Plain Python without ROS, managed with [uv](https://docs.astral.sh/uv/) |

- **Built on first use.** Kinex provisions `.kinex/python/` the first time a device node or program needs Python, and rebuilds it if `python.provider` or `python.interfaces` changes.
- **Included packages.** NumPy, SciPy, OpenCV, Pillow, PyYAML and FFmpeg, plus `rclpy`, `tf2_ros_py`, `rosbag2`, `sensor_msgs`, `trajectory_msgs`, `control_msgs` and `custom_interfaces` in ROS providers.
- **Isolated vendor SDKs.** A device node with conflicting dependencies can run its own interpreter in `runtime.nodes` without affecting the workspace Python that `exec` programs use.

## Permissions

Every tool call the agent makes is checked against the active [approval mode](/docs/agent/#approval-modes) and `kinex.json` rules; slash commands you type yourself run without prompts.

| Permission | Covers | Default |
| --- | --- | --- |
| `device_read` | Reading device outputs (`device` or `devices` tool): joint states, images and descriptions | `ask` |
| `device_act` | Sending commands or service calls via `device`/`devices`, and loading or unloading devices | `ask` |
| `python_tool` | Running a Python program with `exec` (one approval covers all reads and commands inside that run) | `ask` |
| `device_stop` | Stopping devices (`stop` and `/stop`) | always allowed |
| `profile_write` | Writing validated `profile.yaml` and `workspace.yaml` facts | `allow` |
| `setup_plan` | Updating `.kinex/setup/plan.json` | `allow` |
| `record` | Starting, snapping or stopping a recording from the agent | `ask` |
| `unattended` | Launching unattended background runs such as `/code-as-skill` and `/code-as-policy` | `ask` |
| `shell`, `write`, `edit` | Running shell commands and editing workspace files | `ask` |

In `ask` mode, prompts offer allow once, allow for the session or deny; `auto` allows ordinary tool calls but still asks once for `unattended`, and `yolo` allows everything.

```json
{ "permission": { "device_read": "allow", "python_tool": "ask", "shell": "deny" } }
```

Permissions gate agent tool calls, not physical safety or OS isolation. Keep a hardware emergency stop within reach when working on real robots.
