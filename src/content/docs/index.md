---
title: Kinex documentation
description: Kinex connects a coding agent to robots, simulators and models. Install it, open a workspace and give the robot a task.
group: Get started
order: 10
label: Overview
sources: ["README.md", "install.sh", "docs/architecture.md", "docs/overview.md", "package.json"]
---

**Kinex is an open-source robotics harness for coding agents.** Describe a task in plain language: the agent inspects what the robot offers, writes and runs a Python program to perceive and move, checks sensor feedback and decides what to do next.

**The same interface drives any robot and any hardware, physical or simulated.** Run Kinex standalone or inside [Pi, Claude Code and Codex](/docs/plugins/#using-kinex-from-other-harnesses).

| Layer | What it gives the agent | Examples |
| --- | --- | --- |
| [Device layer](/docs/architecture/#device-layer) | Typed ROS 2 interfaces to hardware, simulators and neural models, each described by a profile | `arm`, `gripper`, `camera_wrist`, `sam3`, `world` |
| [Execution layer](/docs/architecture/#execution-layer) | Async Python programs, run with `exec`, that compose device operations to perceive and control | `exec`, `device()`, `world`, `kinex.lib`, saved programs |
| [Skill layer](/docs/architecture/#skill-layer) | Markdown procedures the agent loads on demand, written by hand or distilled from experience | `setup-device`, `calibrate-camera-extrinsics`, a distilled `playbook` |

## Install

```sh
curl -fsSL https://raw.githubusercontent.com/stacx-lab/kinex/main/install.sh | bash
```

| You need | For |
| --- | --- |
| Linux x86-64 or macOS | Kinex itself. ROS 2 robot workspaces run on Linux x86-64. |
| Node.js ≥ 22.19 | Running Kinex (the installer offers to install one if missing). |
| [Pixi](https://pixi.sh), or [uv](https://docs.astral.sh/uv/) without ROS | [Kinex Python](/docs/workspace/#kinex-python), the workspace's isolated Python environment (ROS 2 Jazzy by default, Humble, or plain Python with `uv`). No system ROS install is needed. |

## Start a session

```sh
cd /path/to/workspace
kinex
```

Connect a model provider with `/login`, select a model with `/model`, then choose where your robot comes from:

<nav class="doc-paths" aria-label="Choose your getting started guide">
  <a class="doc-path" href="/docs/simulators/">
    <span class="doc-path-copy">
      <strong>Try Kinex in simulation</strong>
      <span>Launch one of 892 tasks across eight simulators with Kinex-Sim and let the agent solve it.</span>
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
| Understand the design | [Architecture](/docs/architecture/), [Real-sim alignment](/docs/real-sim-alignment/) and [Self-improvement](/docs/self-improvement/) |
| Choose a model, set approvals, manage sessions | [Work with the agent](/docs/agent/) |
| Bring up new hardware and calibrate it | [Onboard & calibrate](/docs/onboarding/) |
| Serve perception, VLA or world-action models as devices | [Integrate neural models](/docs/models/) |
| Save a task program and build library functions | [Save programs](/docs/programs/) |
| Teach the agent my lab's way of doing a task | [Write custom skills](/docs/writing-skills/) |
| Distill task programs, tools and skills in simulation | [Run Code-as-Skill](/docs/run-self-improvement/) |
| Record what the robot saw and did | [Record data](/docs/recording/) |
| Look something up | [Kinex CLI](/docs/cli/), [Kinex slash commands](/docs/slash-commands/), [Kinex-Sim CLI](/docs/kinex-sim/), [Python API](/docs/python-api/), [profiles & ROS interfaces](/docs/profiles/), [workspace & settings](/docs/workspace/) and [troubleshooting](/docs/troubleshooting/) |
