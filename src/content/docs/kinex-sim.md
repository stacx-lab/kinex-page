---
title: Kinex-Sim CLI reference
description: Every Kinex-Sim command, launch option and benchmark configuration across all eight supported simulators.
group: Reference
order: 30
label: Kinex-Sim CLI
sources: ["kinex-sim: src/kinex_sim/cli/main.py", "kinex-sim: docs/README.md", "kinex-sim: simulators/*/simulator.toml"]
---

[Kinex-Sim](https://github.com/stacx-lab/kinex-sim) exposes eight public robotics benchmarks — 14 robot rigs (9 distinct robots, 8–58 DoF) and 892 base tasks — as managed ROS 2 graphs with isolated RoboStack/Pixi environments, native device endpoints and a unified `world` clock. For the step-by-step setup walkthrough, see [Try Kinex in simulation](/docs/simulators/).

## Commands

| Command | Does |
| --- | --- |
| `kinex-sim prepare <sim> [--task <task>]` | Clone pinned upstream sources, download assets, build the ROS 2 overlay and verify readiness |
| `kinex-sim doctor <sim> [--task <task>]` | Check simulator readiness without installing packages or downloading assets |
| `kinex-sim tasks list` | List task IDs, filtered with `--simulator <sim>` or `--robot <id>` (plus robot rigs and `max_steps` budgets with `--json`) |
| `kinex-sim robots list` | List cataloged robot rigs across all simulators |
| `kinex-sim setup <sim/task> [options]` | Export a ready-to-load `.kinex/` workspace into `--directory <dir>` (default: here), matching the run's `--domain-id`, `--seed` and `--config`. It refuses a directory that already holds a workspace. |
| `kinex-sim launch <sim[/task]> [options]` | Start one episode's ROS 2 graph on a leased or explicit domain |
| `kinex-sim demo <sim[/task]> [options]` | Launch an episode, stepped by default, and run the simulator's built-in smoke controller |
| `kinex-sim describe --domain-id <n>` | Print the live run's task instruction, seed and episode metadata on domain `<n>` |
| `kinex-sim status [run]` | Show run state, domain ID, live world time and recording metadata |
| `kinex-sim judge [run]` | Report the benchmark's own verdict (success, reward, reason, steps) once the episode has ended or the run stopped, `pending` before that. Reward never reaches the agent. |
| `kinex-sim exec <run> -- <command...>` | Run a command inside the run's isolated environment, ROS overlay and `ROS_DOMAIN_ID` |
| `kinex-sim stop [run]` | Stop the simulator graph, drain spectator recorders and release the domain lease |

Every command accepts `--project <path>` to target a specific Kinex-Sim checkout, and all but `exec` accept `--json` for machine-readable output. When only one local run is active, `status`, `judge` and `stop` may omit `[run]`.

## Launch options

### Execution and episodes

| Option | Meaning | Default |
| --- | --- | --- |
| `--execution-mode realtime\|stepped` | Pace physics with wall time or advance strictly on `world/wait` calls | `realtime` (`demo`: `stepped`) |
| `--domain-id <n>` | Explicit `ROS_DOMAIN_ID`, 0–101. `setup` defaults to 0 while `launch` leases a free one from 1–99, so pass the same ID to both. | leased automatically |
| `--seed <n>` | Episode scene and object placement seed | simulator default |
| `--config <name>` | Alternative device configuration declared by the simulator; `default` names the standard devices | standard devices |
| `--split pretrain\|target\|all` | Scene split for simulators that declare splits (`robocasa`) | all scenes |
| `--layout-id <1-60>`, `--style-id <1-60>` | Explicit kitchen layout or style override (`robocasa`) | chosen by `--seed` |
| `--early-stop` | End the episode immediately when the native evaluator reports task success or failure | run until the step limit in stepped mode, or until stopped |
| `--detach` | `launch` only: return once the `world` node, clock and recorder hold initial frames | stay in foreground |
| `--timeout <seconds>` | Maximum wall time allowed for simulator startup. Allow `1800` for RoboDojo's first launch while shaders compile, and for every BEHAVIOR or HandsOn launch. | `900` |

Each `launch` runs a single episode with no reset service; stop the run and launch a new one to start another episode.

### Spectator recording

Spectator streams render on separate off-screen targets so they never alter observation camera resolutions, and stepped recordings pause physics until frames are acknowledged so zero frames drop. Every `--record-*` option needs `--record`.

| Option | Meaning | Default |
| --- | --- | --- |
| `--record <dir>` | Enable spectator recording into a new or empty directory | off |
| `--record-type mp4\|bag\|both` | Write H.264 `.mp4` per view, an MCAP `rosbag2` or both | `mp4` |
| `--record-rate <Hz>` | Spectator frames per simulated second (`≤ 50`) | `10` |
| `--record-size <WxH>` | Spectator frame resolution (`16x16` to `3840x2160`) | `960x720` |
| `--record-views <name,...>` | Comma-separated subset of spectator views to render and record | all simulator views |
| `--record-quality <crf>` | H.264 constant rate factor (`0`–`51`, lower is sharper) | `20` |

## Simulators

| Simulator | Engine | Robot rig | Tasks |
| --- | --- | --- | --- |
| `abc` | MuJoCo | Dual YAM arms + grippers | 33 |
| `libero` | MuJoCo / robosuite | Franka Panda + gripper | 130 |
| `robotwin` | SAPIEN | Dual ALOHA AgileX arms + grippers | 50 |
| `robodojo` | Isaac Sim 5.1 | Dual ARX X5 arms + grippers | 42 (+12 random) |
| `robocasa` | MuJoCo / robosuite | PandaOmron mobile manipulator (`base`, `torso`, `arm`, `gripper`) | 365 |
| `behavior` | Isaac Sim 5.1 / OmniGibson | Galaxea R1Pro mobile bimanual | 100 |
| `handson` | Isaac Sim 5.1 / Isaac Lab | Dual ROKAE AR5 arms + 20-DoF Wuji hands | 66 |
| `bidex` | MuJoCo | Dual Franka FR3v2 or Astribot S1 + Sharpa hands | 106 (×2 ID/OOD) |

### Device configurations

Each simulator starts with its standard devices, which `--config default` also selects; `--config <name>` swaps in another way of commanding or sensing them. RoboDojo's and RoboCasa's standard devices are their `basic` configuration, so `--config basic` selects them too. Pass the same `--config` to `kinex-sim setup` and `kinex-sim launch` so the exported `.kinex/devices/` profiles match the live endpoints.

| Simulator | `--config` | Control | Sensing and shipped library |
| --- | --- | --- | --- |
| `abc` | default | Joint trajectories, `0..1` grip | 3× RGB-D |
| `libero` | default | Joint trajectories, gripper fingers in metres | 2× RGB |
| | `osc` | Flange `pose_target`, run by robosuite's `OSC_POSE` controller | 2× RGB |
| `robotwin` | default | Joint trajectories, `0..1` grip | 3× RGB-D |
| `robodojo` | default (`basic`) | Arm `joint_target` and gripper `target` on topics | 3× RGB |
| | `depth` | As default | 3× RGB-D |
| | `goals` | Arm `move` (cuRobo IK, no path planning around objects), gripper `grasp` and `release` actions | 3× RGB, `kinex.lib.perception` |
| | `hexashell` | HexaShell's goals: arm `move`, home and planning, gripper `grasp` and `release` | 3× RGB, `kinex.lib.arms` and `kinex.lib.perception` |
| | `v10` | As default | 3× RGB, a 16-module tool library and 7 skills |
| `robocasa` | default (`basic`) | Arm and torso `joint_target` (robosuite's `JOINT_POSITION`), gripper `target`, base `Twist` | 3× RGB-D |
| | `goals` | Arm `move` (upstream's `OSC_POSE`), gripper `grasp` and `release` actions, torso `joint_target`, base `Twist` | 3× RGB-D, `kinex.lib.perception` |
| | `hexashell` | HexaShell's goals for the arm, gripper, base and torso | 3× RGB-D, `kinex.lib.kitchen` and `kinex.lib.perception` |
| | `v10` | As default | 3× RGB-D, `kinex.lib.kitchen` and 7 skills |
| `behavior` | default | Base `Twist`, joint trajectories, `-1..1` grip | 3× RGB-D |
| `handson` | default | Arm `pose_target`, hand `joint_target` | 3× RGB; the lensed `head_camera` serves `project` and `unproject` |
| `bidex` | default | Arm and hand `joint_target` | 3× RGB-D |

RoboCasa also takes the scene flags `--split`, `--layout-id` and `--style-id` (see [Launch options](#launch-options)). HandsOn tasks and BiDex's OOD tasks place their cameras per seed, so pass the same `--seed` to `setup` and `launch`.

## Environment variables

| Variable | Meaning | Default |
| --- | --- | --- |
| `KINEX_SIM_PROJECT` | Default Kinex-Sim checkout path when `--project` is omitted | current checkout |
| `KINEX_SIM_ASSET_ROOT` | Shared directory for downloaded benchmark assets | `.runtime/assets` |
| `KINEX_SIM_ASSET_SEED` | Pre-extracted `<dir>/<simulator>/...` depot to adopt offline without downloading | unset |
| `KINEX_SIM_BEHAVIOR_ACCEPT_LICENSE` | Set to `YES` to accept the BEHAVIOR dataset license, which `prepare behavior` requires | unset |
| `CUDA_VISIBLE_DEVICES` | GPU the Isaac Sim simulators run on (the first one listed) | GPU 0 |
