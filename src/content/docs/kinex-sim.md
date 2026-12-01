---
title: Kinex-Sim CLI reference
description: Every kinex-sim command, launch option and benchmark configuration across all eight supported simulators.
group: Reference
order: 30
label: Kinex-Sim CLI
sources: ["kinex-sim: src/kinex_sim/cli/main.py", "kinex-sim: docs/README.md", "kinex-sim: simulators/*/simulator.toml"]
---

[kinex-sim](https://github.com/stacx-lab/kinex-sim) exposes eight public robotics benchmarks — 14 robot embodiments (8–58 DoF) and 892 base tasks — as managed ROS 2 graphs with isolated RoboStack/Pixi environments, native device endpoints and a unified `world` clock. For the step-by-step setup walkthrough, see [Run in simulation](/docs/simulators/).

## Commands

| Command | Does |
| --- | --- |
| `kinex-sim prepare <sim> [--task <task>]` | Clone pinned upstream sources, download assets, build the ROS 2 overlay and verify readiness |
| `kinex-sim doctor <sim> [--task <task>]` | Check simulator readiness without installing packages or downloading assets |
| `kinex-sim tasks list [--simulator <sim>] [--robot <id>]` | List task IDs (plus robot rigs and `max_steps` budgets with `--json`) |
| `kinex-sim robots list` | List cataloged robot rigs across all simulators |
| `kinex-sim setup <sim/task> [--directory <dir>] [--domain-id <n>] [--seed <n>] [--config <name>]` | Export a ready-to-load `.kinex/` workspace matching a task, seed and configuration |
| `kinex-sim launch <sim[/task]> [options]` | Start one episode's ROS 2 graph on a leased or explicit domain |
| `kinex-sim demo <sim[/task]> [options]` | Launch an episode and run the simulator's built-in smoke controller |
| `kinex-sim describe --domain-id <n>` | Print the live run's task instruction, seed and episode metadata on domain `<n>` |
| `kinex-sim status [run]` | Show run state, domain ID, episode termination reason and recording metadata |
| `kinex-sim judge [run]` | Query the benchmark's native task evaluator without exposing reward topics to the agent |
| `kinex-sim exec <run> -- <command...>` | Run a command inside the run's isolated environment, ROS overlay and `ROS_DOMAIN_ID` |
| `kinex-sim stop [run]` | Stop the simulator graph, drain spectator recorders and release the domain lease |

All management commands accept `--project <path>` to target a specific `kinex-sim` checkout and `--json` for machine-readable output. When only one local run is active, `status`, `judge` and `stop` may omit `[run]`.

## Launch options

### Execution and episodes

| Option | Meaning | Default |
| --- | --- | --- |
| `--execution-mode realtime\|stepped` | Pace physics with wall time or advance strictly on `world/wait` calls | `realtime` |
| `--domain-id <n>` | Explicit `ROS_DOMAIN_ID` (pass the same ID to `kinex-sim setup`) | leased automatically |
| `--seed <n>` | Episode scene and object placement seed | simulator default |
| `--config <name>` | Alternative device configuration declared by the simulator | standard devices |
| `--split pretrain\|target\|all` | Scene split for simulators that declare splits (`robocasa`) | all scenes |
| `--layout-id <1-60>`, `--style-id <1-60>` | Explicit kitchen layout or style override (`robocasa`) | chosen by `--seed` |
| `--early-stop` | End the episode immediately when the native evaluator reports task success or failure | run until step limit |
| `--detach` | Return once the `world` node, clock and recorder hold initial frames | stay in foreground |
| `--timeout <seconds>` | Maximum wall time allowed for simulator startup (use `1800` on first Isaac Sim shader build) | `900` |

Each `launch` runs a single episode with no reset service; stop the run and launch a new one to start another episode.

### Spectator recording

Spectator streams render on separate off-screen targets so they never alter observation camera resolutions, and stepped recordings pause physics until frames are acknowledged so zero frames drop.

| Option | Meaning | Default |
| --- | --- | --- |
| `--record <dir>` | Enable spectator recording into a new or empty directory | off |
| `--record-type mp4\|bag\|both` | Write H.264 `.mp4` per view, Zstd MCAP `rosbag2` or both | `mp4` |
| `--record-rate <Hz>` | Spectator frames per simulated second (`≤ 50`) | `10` |
| `--record-size <WxH>` | Spectator frame resolution (`16x16` to `3840x2160`) | `960x720` |
| `--record-views <name,...>` | Comma-separated subset of spectator views to render and record | all simulator views |
| `--record-quality <crf>` | H.264 constant rate factor (`0`–`51`, lower is sharper) | `20` |

## Simulators

Pass the same `--config` flag to both `kinex-sim setup` and `kinex-sim launch` so exported `.kinex/devices/` profiles match the live endpoints.

| Simulator | Engine | Robot rig | Tasks | Default control & sensing | `--config` & scene flags |
| --- | --- | --- | --- | --- | --- |
| `abc` | MuJoCo | Dual YAM arms + grippers | 33 | Joint trajectories, `0..1` grip, 3× RGB-D | — |
| `libero` | MuJoCo / robosuite | Franka Panda + gripper | 130 | Joint trajectories, finger metres, 2× RGB | `--config osc`: `OSC_POSE` flange `pose_target` |
| `robotwin` | SAPIEN | Dual ALOHA AgileX arms + grippers | 50 | Joint trajectories, `0..1` grip, 3× RGB-D | — |
| `robodojo` | Isaac Sim 5.1 | Dual ARX X5 arms + grippers | 42 (+12 random) | cuRobo `move` / `grasp` / `release` actions, 3× RGB + `.kinex/lib/perception.py` | `--config depth`: 3× RGB-D; `--config basic`: topic joint & grip targets |
| `robocasa` | MuJoCo / robosuite | PandaOmron (`base`, `torso`, `arm`, `gripper`) | 365 | `OSC_POSE` `arm/pose_target`, body `Twist`, 3× RGB | `--config basic`: `arm/joint_target` + 3× RGB-D; `--split`, `--layout-id`, `--style-id` |
| `behavior` | Isaac Sim 5.1 / OmniGibson | Galaxea R1Pro mobile bimanual | 100 | `Twist` base, joint trajectories, `-1..1` grip, 3× RGB-D | — |
| `handson` | Isaac Sim 5.1 / Isaac Lab | Dual ROKAE AR5 arms + 20-DoF Wuji hands | 66 | Arm `pose_target`, hand `joint_target`, 3× RGB (lensed `head_camera` `project` / `unproject`) | Pass matching `--seed` to `setup` |
| `bidex` | MuJoCo | Dual Franka FR3v2 or Astribot S1 + Sharpa hands | 106 (×2 ID/OOD) | Arm & hand `joint_target`, 3× RGB-D (per-seed mounts on OOD) | Pass matching `--seed` to `setup` on OOD tasks |

## Environment variables

| Variable | Meaning | Default |
| --- | --- | --- |
| `KINEX_SIM_PROJECT` | Default `kinex-sim` checkout path when `--project` is omitted | current checkout |
| `KINEX_SIM_ASSET_ROOT` | Shared directory for downloaded benchmark assets | `.runtime/assets` |
| `KINEX_SIM_ASSET_SEED` | Pre-extracted `<dir>/<simulator>/...` depot to adopt offline without downloading | unset |
| `HF_TOKEN` | Hugging Face access token for gated benchmark datasets | unset |
