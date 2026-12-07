---
title: Workspace and settings
description: What lives in .kinex/, lookup precedence, kinex.json settings, the Kinex Python environment and agent permissions.
group: Reference
order: 60
label: Workspace & settings
sources: ["docs/overview.md", "docs/communication.md", "docs/agent-integration.md", "packages/core/src/config/config.ts", "packages/core/src/permission/index.ts", "packages/core/src/python/ros-project.txt", "src/integration/interaction.ts"]
---

A Kinex workspace is a `.kinex/` folder holding one robot's devices, programs, skills, recordings and runtime settings. Start `kinex` in the directory containing `.kinex/` or in any subdirectory below it; for YAML schemas of `workspace.yaml` and `profile.yaml`, see [Profiles & ROS interfaces](/docs/profiles/).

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
    ├── programs/               # saved task programs, run with /exec
    ├── lib/                    # Python function-library modules, as kinex.lib.<module>
    ├── skills/<name>/SKILL.md  # workspace custom skills
    ├── device/                 # workspace device guides for setup-device
    ├── tools/                  # custom agent tools (.ts or .js), no install needed
    ├── setup/plan.json         # onboarding and calibration plan
    ├── calib/<run>/            # calibration samples and solver receipts
    ├── code-as-skill/          # a self-improvement campaign and its library versions
    ├── code-as-policy/         # a one-task campaign and its program versions
    ├── recordings/             # recorded runs (.mp4 video and Zstd MCAP rosbag2)
    ├── flow/                   # HTML flow charts written by /visualize
    ├── agent/settings.json     # Pi packages installed for this project (kinex install -l)
    └── python/                 # workspace Kinex Python environment
```

Folders appear on demand; an empty directory is a valid starting point. Conversation transcripts live outside the workspace, under `~/.local/share/kinex/agent/sessions/` (or `KINEX_DATA_DIR`), filed by the folder you start Kinex in.

`kinex install -l` writes `.kinex/agent/settings.json` in the folder you run it from, so run it at the workspace root: a new `.kinex/` in a subfolder would shadow the workspace.

### Where Kinex looks

The nearest `.kinex/` at or above the working directory defines the active robot and its `devices/`. Reusable `lib/`, `skills/`, `tools/` and `device/` entries resolve nearest-first across four roots:

1. the workspace's `.kinex/`;
2. `.kinex/` folders in parent directories above it;
3. `~/.config/kinex/` (`KINEX_CONFIG_DIR`) for user-wide defaults;
4. built-in assets shipped with Kinex.

The first match for a name wins, so a workspace file cleanly overrides a built-in skill or library module. Two exceptions: a custom tool can't replace a built-in Kinex or Pi tool, and a `lib/` folder without `__init__.py` merges its modules with the same folder in the other roots.

## Settings

Settings live in `.kinex/kinex.json` for one workspace and `~/.config/kinex/kinex.json` globally. `kinex.jsonc` works too, as does a `kinex.json` or `kinex.jsonc` directly in a project folder. Kinex merges every one it finds in the working directory and the directories above it over the global file, and the nearest wins.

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
| `python.interfaces` | Source directories of extra ROS interface packages to build with `colcon`, relative to `.kinex/` (ROS providers only) | none |
| `permission.<name>` | `allow`, `ask` or `deny` for one [permission](#permissions) | see below |
| `record.max_mb` | Maximum size in MB before a [recording](/docs/recording/) stops automatically | `4096` |

## Kinex Python

Programs, library modules, managed device nodes and recording all run in one isolated Python environment per workspace under `.kinex/python/`: Python 3.12 with the ROS providers, 3.11 or later with `uv`. Kinex never mutates your shell environment or requires a system ROS installation.

| `python.provider` | Environment |
| --- | --- |
| `ros-jazzy` (default) | ROS 2 Jazzy from RoboStack, managed with [Pixi](https://pixi.sh) on Linux x86-64 |
| `ros-humble` | ROS 2 Humble from RoboStack, managed with Pixi on Linux x86-64 |
| `uv` | Plain Python without ROS, managed with [uv](https://docs.astral.sh/uv/) |

- **Built on first use.** Kinex provisions `.kinex/python/` the first time a device node or program needs Python. A ROS environment rebuilds when `python.provider` or `python.interfaces` changes, or when an interface package's sources change; a `uv` environment is created only when missing.
- **Included packages.** NumPy, SciPy, OpenCV, Pillow and PyYAML, plus FFmpeg, `rclpy`, `tf2_ros_py`, `rosbag2`, `sensor_msgs`, `trajectory_msgs`, `control_msgs` and [`custom_interfaces`](/docs/profiles/#custom-ros-interfaces) in ROS providers.
- **Adding packages.** With `uv`, packages you add with `uv add --project .kinex/python` stay. ROS providers rewrite `.kinex/python/pixi.toml` on every build, so hand edits there are lost.
- **Isolated vendor SDKs.** A device whose SDK needs its own environment declares `runtime.interpreter` in its profile, as a path relative to the device's folder. Its nodes run there, while `exec` programs, the library and recording keep using the workspace Python.

## Permissions

In `ask` mode, the agent's calls that act on the robot or change files are checked against the rules in `kinex.json`; reading files, browsing the library and skills, and stopping devices are never checked. `auto` and `yolo` allow every call without reading the rules, so a `deny` rule only holds in `ask` mode. Commands you type yourself, such as `/load` or `/exec`, run without prompts, but workflows such as `/onboarding` hand work to the agent, whose calls are checked as usual. See [approval modes](/docs/agent/#approval-modes).

| Permission | Covers | Default |
| --- | --- | --- |
| `device_read` | Checking a device's status with the `device` tool, and taking a recording snapshot | `ask` |
| `device_act` | Loading, unloading or stopping a device with the `device` tool | `ask` |
| `python_tool` | Running a Python program with `exec`, where devices are read and commanded (one approval covers the whole run) | `ask` |
| `device_stop` | Stopping devices with the `device_stop` tool | always allowed |
| `profile_write` | Writing validated `profile.yaml` and `workspace.yaml` facts | `allow` |
| `setup_plan` | Updating `.kinex/setup/plan.json` | `allow` |
| `record` | Starting or stopping a recording from the agent, which has recording controls only with `--enable-recording` | `ask` |
| `shell`, `write`, `edit` | Running shell commands, and writing or editing files anywhere | `ask` |

In `ask` mode, a prompt offers allow once, allow for the session or deny, and a denial ends the agent's turn. A value other than `allow`, `ask` or `deny` counts as `ask`, as does any permission name without a rule, so a custom tool can ask under a name of its own.

```json
{ "permission": { "device_read": "allow", "python_tool": "ask", "shell": "deny" } }
```

Permissions gate agent tool calls, not physical safety or OS isolation. Keep a hardware emergency stop within reach when working on real robots.
