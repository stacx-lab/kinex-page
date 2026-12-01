---
title: Try it in simulation
description: Launch a simulator task with kinex-sim, open its exported workspace in Kinex and let the agent solve it.
group: Get started
order: 20
label: Simulators
sources: ["README.md", "docs/setup.md", "kinex-sim: README.md", "kinex-sim: docs/README.md", "kinex-sim: docs/devices.md", "kinex-sim: docs/kinex.md", "kinex-sim: src/kinex_sim/cli/main.py"]
---

[kinex-sim](https://github.com/stacx-lab/kinex-sim) exposes eight robotics benchmarks as native ROS 2 graphs and exports a ready-to-load Kinex workspace for each task. Simulated arms, hands, bases and cameras follow the exact same [device](/docs/devices/) contract as physical hardware.

| Simulator | Robot | Tasks | Example task |
| --- | --- | ---: | --- |
| [ABC](https://github.com/stacx-lab/kinex-sim/blob/main/docs/abc.md) | Dual YAM arms | 33 | `abc/ball-tray-balancing` |
| [LIBERO](https://github.com/stacx-lab/kinex-sim/blob/main/docs/libero.md) | Franka Panda | 130 | `libero/libero-spatial-01` |
| [RoboTwin 2.0](https://github.com/stacx-lab/kinex-sim/blob/main/docs/robotwin.md) | Dual ALOHA AgileX arms | 50 | `robotwin/beat-block-hammer-aloha-agilex` |
| [RoboDojo](https://github.com/stacx-lab/kinex-sim/blob/main/docs/robodojo.md) | Dual ARX X5 arms | 42 | `robodojo/align-blocks` |
| [RoboCasa](https://github.com/stacx-lab/kinex-sim/blob/main/docs/robocasa.md) | PandaOmron mobile manipulator | 365 | `robocasa/add-ice-cubes` |
| [BEHAVIOR](https://github.com/stacx-lab/kinex-sim/blob/main/docs/behavior.md) | Galaxea R1Pro mobile bimanual | 100 | `behavior/assembling-gift-baskets` |
| [HandsOn](https://github.com/stacx-lab/kinex-sim/blob/main/docs/handson.md) | Dual ROKAE AR5 arms with Wuji hands | 66 | `handson/t24-place-ball-in-bowl` |
| [BiDex-100](https://github.com/stacx-lab/kinex-sim/blob/main/docs/bidex.md) | Dual Franka FR3v2 or Astribot S1 with Sharpa hands | 106 | `bidex/make-espresso` |

RoboDojo also ships 12 `*_random` generalization layouts, and BiDex-100 exports both ID and OOD splits (with per-seed camera mounts on HandsOn and BiDex-100 OOD). This walkthrough uses LIBERO; install Kinex first ([Install](/docs/#install)).

## 1. Install kinex-sim

You need Linux x86-64, Git, [uv](https://docs.astral.sh/uv/), [Pixi](https://pixi.sh) and an EGL-capable graphics driver; Isaac Sim benchmarks (`robodojo`, `behavior` and `handson`) also require an NVIDIA GPU.

```sh
git clone https://github.com/stacx-lab/kinex-sim.git
cd kinex-sim
bash tools/bootstrap.sh
source .venv/bin/activate
kinex-sim prepare libero                 # download sources, assets and ROS overlay once
kinex-sim tasks list --simulator libero  # browse available tasks
```

## 2. Export the task's workspace

```sh
kinex-sim setup libero/libero-spatial-01 --directory ~/kinex-libero --domain-id 83
```

`setup` writes `~/kinex-libero/.kinex/` offline (`arm`, `gripper`, `camera_agentview`, `camera_wrist` and `world`) with calibrated profiles pointing directly at the simulator's endpoints. Export a fresh workspace whenever you switch tasks, configurations or OOD camera seeds.

## 3. Launch the task

Launch the same task on the **same ROS domain**:

```sh
kinex-sim launch libero/libero-spatial-01 --execution-mode stepped --domain-id 83
```

| `--execution-mode` | Physics behavior |
| --- | --- |
| `realtime` (default) | Advances continuously at wall-clock pace |
| `stepped` | Advances only while a program awaits `world.wait`, `world.rate` or an action goal |

Use `stepped` for agent runs so model reasoning time never consumes episode time; Ctrl-C stops a foreground run.

## 4. Give the agent the task

In a second terminal, inspect the task instruction and start Kinex inside the exported workspace:

```sh
kinex-sim describe --domain-id 83      # from the kinex-sim checkout
cd ~/kinex-libero
kinex
```

Paste the instruction as your prompt:

> Pick up the black bowl between the plate and the ramekin and place it on the plate.

- **First-run Python build.** The first `exec` provisions [Kinex Python](/docs/workspace/#kinex-python) once for the workspace.
- **Approvals and images.** Approve calls as prompted or switch [approval mode](/docs/agent/#approval-modes) with `/mode`; Ctrl+O expands tool results and attached camera frames.

## 5. Check the outcome

`kinex-sim` runs the benchmark's native success evaluator out of band so reward signals never leak to the agent:

```sh
kinex-sim judge --json
```

Each launch is a single episode with no reset service — stop the run and launch again to retry, or run [`/code-as-policy` and `/code-as-skill`](/docs/self-improvement/) to practise across seeds and tasks automatically.

## Useful options

| Option | Effect |
| --- | --- |
| `launch --detach` | Return once ready and print the run ID for `kinex-sim status`, `judge` and `stop` |
| `launch --record DIR` | Record off-screen spectator views (`--record-type mp4`, `bag` or `both`) |
| `launch --seed N`, `setup --seed N` | Pin scene placement and per-seed camera mounts |
| `launch --config NAME`, `setup --config NAME` | Switch device sets, such as LIBERO's `osc`, RoboDojo's `depth` or RoboCasa's `basic` |

To record the agent's own device streams and session trace, use [`/record`](/docs/recording/); if you restart the simulator while Kinex is open, run `/unload all` and `/load all`. See the [Kinex-Sim CLI reference](/docs/kinex-sim/) for every command, flag and simulator configuration.
