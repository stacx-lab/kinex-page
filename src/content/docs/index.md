---
title: Kinex documentation
description: Kinex connects a coding agent to robots, simulators and models. Install it, open a workspace and give the robot a task.
group: Get started
order: 10
label: Overview
sources: ["README.md", "install.sh", "docs/architecture.md", "docs/overview.md", "package.json"]
---

Kinex is an open-source robotics harness for coding agents. Describe a task in plain language: the agent inspects what the robot offers, writes and runs a Python program to perceive and move, checks sensor feedback and decides what to do next.

The same interface runs on physical hardware and in simulation, standalone or inside Pi, Claude Code and Codex.

| Layer | What it gives the agent | Examples |
| --- | --- | --- |
| [Devices](/docs/devices/) | Typed ROS 2 topics, services and actions for hardware, simulators and models | `arm`, `gripper`, `camera_wrist`, `sam3`, `world` |
| [Graph](/docs/graph/) | Python programs written and run to perceive, compute and control | `exec`, `device()`, `world`, `kinex.lib`, saved programs |
| [Skills](/docs/skills/) | Written procedures loaded on demand or distilled from experience | `setup-device`, `calibrate-camera-extrinsics`, `/code-as-skill` |

## Install

```sh
curl -fsSL https://raw.githubusercontent.com/stacx-lab/kinex/main/install.sh | bash
```

| You need | For |
| --- | --- |
| Linux x86-64 or macOS | Kinex itself. ROS 2 robot workspaces run on Linux x86-64. |
| Node.js ≥ 22.19 | Running Kinex (the installer offers to install one if missing). |
| [Pixi](https://pixi.sh) | [Kinex Python](/docs/workspace/#kinex-python), the workspace's isolated ROS 2 environment (Jazzy by default or Humble). No system ROS install is needed. |

## Start a session

```sh
cd /path/to/workspace
kinex
```

Connect a model provider with `/login`, select a model with `/model`, then choose where your robot comes from:

<nav class="doc-paths" aria-label="Choose your getting started guide">
  <a class="doc-path" href="/docs/simulators/">
    <span class="doc-path-copy">
      <strong>Try it in simulation</strong>
      <span>Launch one of 892 tasks across eight simulators with kinex-sim and let the agent solve it.</span>
    </span>
    <span class="doc-path-arrow" aria-hidden="true">→</span>
    <span class="doc-path-destination">Simulators</span>
  </a>
  <a class="doc-path" href="/docs/real-robots/">
    <span class="doc-path-copy">
      <strong>Connect a real robot</strong>
      <span>Describe your hardware and task with <code>/onboarding</code>. Robots that already run ROS 2 keep their drivers.</span>
    </span>
    <span class="doc-path-arrow" aria-hidden="true">→</span>
    <span class="doc-path-destination">Real robots</span>
  </a>
  <a class="doc-path" href="/docs/plugins/#using-kinex-from-other-harnesses">
    <span class="doc-path-copy">
      <strong>Stay in your own agent</strong>
      <span>Install the Kinex plugin for Pi, Claude Code or Codex and ask it to “Start Kinex”.</span>
    </span>
    <span class="doc-path-arrow" aria-hidden="true">→</span>
    <span class="doc-path-destination">Plugins</span>
  </a>
</nav>

## Where to go next

| I want to… | Read |
| --- | --- |
| Understand the design | [Architecture](/docs/architecture/), then [Devices](/docs/devices/), [Graph](/docs/graph/) and [Skills](/docs/skills/) |
| Choose a model, set approvals, manage sessions | [Work with the agent](/docs/agent/) |
| Bring up new hardware and calibrate it | [Onboard & calibrate](/docs/onboarding/) |
| Serve perception, VLA or world-action models as devices | [Integrate neural models](/docs/models/) |
| Save a task program and build reusable tools | [Save programs & tools](/docs/programs/) |
| Teach the agent my lab's way of doing a task | [Write custom skills](/docs/writing-skills/) |
| Distill task programs, tools and skills in simulation | [Run self-improvement](/docs/self-improvement/) |
| Record what the robot saw and did | [Record data](/docs/recording/) |
| Look something up | [Kinex CLI](/docs/cli/), [Kinex slash commands](/docs/slash-commands/), [Kinex-Sim CLI](/docs/kinex-sim/), [Python API](/docs/python-api/), [profiles & ROS interfaces](/docs/profiles/), [workspace & settings](/docs/workspace/) and [troubleshooting](/docs/troubleshooting/) |

## About this version

These pages describe **Kinex 1.1.4**, which bundles the Pi coding agent 1.6.0 and tracks source commit [`7c83af5`](https://github.com/stacx-lab/kinex/tree/7c83af52e0dd884c65df803f663d9263ddbb3d35) (2026-11-25).

### New in 1.1.4

- **Device handles and unified world time.** Programs address endpoints directly with `device(name)` (`.topic()`, `.service()`, `.action()`, `.profile` and `.describe()`) and pace execution through `world` (`now()`, `wait()` and `rate()`).
- **Self-improvement.** [`/code-as-policy` and `/code-as-skill`](/docs/self-improvement/) run parallel sandboxed waves in simulation to synthesize task programs or distill versioned skills and `kinex.lib` functions.
- **Programs, subagents and flow charts.** Reusable async code lives in `kinex.lib`, saved programs run without a model via `/exec`, `subagent()` handles mid-program visual judgments and `/visualize` renders control flow as HTML.
- **Video and MCAP recording.** [`/record`](/docs/recording/) writes fragmented H.264 `.mp4` streams for RGB cameras alongside Zstd-compressed MCAP `rosbag2` archives at per-operation rates.
- **Eight-benchmark `kinex-sim` and stateful calibration.** [`kinex-sim`](/docs/kinex-sim/) runs 892 tasks across eight simulators (14 robot embodiments, 8–58 DoF) as native ROS 2 graphs, and `kinex.lib.calibration` logs verified solver receipts under `.kinex/calib/`.

Documentation for Kinex 1.0 remains archived at [v1.0.0 docs](/docs/v1.0/). Kinex is licensed under the [Apache License 2.0](https://github.com/stacx-lab/kinex/blob/main/LICENSE), with bundled component licenses listed in [third-party notices](https://github.com/stacx-lab/kinex/blob/main/THIRD_PARTY_NOTICES.txt).
