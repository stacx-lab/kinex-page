---
title: Kinex slash commands
description: The commands you type inside a Kinex session and the keys that go with them.
group: Reference
order: 20
label: Kinex slash commands
sources: ["docs/commands.md", "packages/core/src/commands.ts", "packages/setup/src/integration.ts", "packages/self-improve/src/integration.ts", "src/integration/commands.ts", "src/integration/extension.ts"]
---

Type `/` in a session to search every command; device names and subcommands complete with Tab. Device, program and recording commands run immediately without the model and also work from the shell (`kinex run "/ping all"`), whereas `/register`, `/onboarding`, `/calibrate` and self-improvement runs hand guided workflows to the agent.

## Devices

| Command | Does |
| --- | --- |
| `/devices` | List devices and whether each is set to load |
| `/load <device\|all>` | Connect a device, starting the nodes it declares, and wait until it is ready |
| `/unload <device\|all>` | Disconnect a device and release its resources |
| `/ping <device\|all>` | Check live status without starting anything |
| `/stop [device]` | Cancel the agent's response, stop motion and cancel commanding programs. Never asks for approval. |
| `/register <type-or-template>` | Have the agent set up a new device of this type or template; it stays unloaded |
| `/unregister <device>` | After confirmation, unload a device and delete its profile, node and local files |

To restart a device after editing its profile or node, run `/unload` and then `/load`.

## Programs

| Command | Does |
| --- | --- |
| `/exec <file.py> [name=value ...]` | Run a saved program without the model |
| `/lib [module[.function]]` | Browse the function library: modules, a module's functions or one signature |
| `/visualize <file.py[:function]\|module.function> [output.html]` | Render a program or library function as an HTML flow chart |

While the agent is idle, Escape cancels a running `/exec`. See [Save programs & tools](/docs/programs/).

## Recording

| Command | Does |
| --- | --- |
| `/record start <device=Hz \| device.op=Hz[:video\|:bag] ...> [instruction]` | Start recording devices or individual operations at the given rates |
| `/record snap <device ...> [note]` | Save one snapshot and mark the moment |
| `/record status` | Show the active recording and summaries of recent ones |
| `/record stop [success\|failure\|partial] [note]` | Stop and save with an optional outcome |

Add `--verbose` after the action, as in `/record status --verbose`, to include empty fields. See [Record data](/docs/recording/).

## Setup

| Command | Does |
| --- | --- |
| `/onboarding [description]` | Set the robot up for a task: devices, checks and required calibration |
| `/calibrate [scope]` | Calibrate what you describe or continue the current calibration plan |

See [Onboard & calibrate](/docs/onboarding/).

## Self-improvement

| Command | Does |
| --- | --- |
| `/code-as-skill <what to practise>` | Plan and run multi-task waves that distill reusable skills and `kinex.lib` code |
| `/code-as-skill install <version> [run]` | Install a distilled version (`v1`, `v2`, ...) into this workspace |
| `/code-as-policy <task to practise>` | Plan and run single-task trials across seeds and layouts to synthesize one program |
| `/<strategy> status [run]` | Show wave, trial and distillation progress for `/code-as-skill` or `/code-as-policy` |
| `/<strategy> resume [run]` | Resume a stopped or interrupted run from completed waves and trials |
| `/<strategy> stop` | Stop active trial jobs and unschedule the current run |

Runs require `unattended` permission once before background execution starts. See [Run self-improvement](/docs/self-improvement/).

## Agent and sessions

`/mode` is Kinex's own; the rest come from Pi. See [Work with the agent](/docs/agent/).

| Command | Does |
| --- | --- |
| `/mode [ask\|auto\|yolo]` | Choose how much the agent asks before acting; bare `/mode` opens a picker |
| `/login`, `/logout` | Connect or disconnect a model provider |
| `/model`, `/thinking` | Choose the model and its reasoning effort |
| `/new`, `/resume` | Start a new session or switch to a saved one |
| `/tree`, `/fork`, `/clone` | Browse branches, branch from an earlier message or copy the session |
| `/name`, `/session` | Name the session or show its details |
| `/compact [instructions]` | Summarize the conversation to free up context |
| `/export [path]` | Save the session as HTML or JSONL |
| `/copy` | Copy the agent's last reply |
| `/settings`, `/hotkeys` | Open preferences or list keyboard shortcuts |
| `/reload` | Reload extensions, skills, prompts and themes without reloading devices |
| `/quit` | Exit Kinex |

Installed packages can add commands of their own. Start a line with `!` to run a shell command directly.

## Keys

| Key | Does |
| --- | --- |
| Enter | Send, or steer the agent while it is working |
| Shift+Enter | Insert a new line |
| Alt+Enter | Queue a follow-up for when the agent finishes |
| Escape | Interrupt the agent or cancel a running command. Use `/stop` to stop the robot too. |
| Ctrl+O | Expand or collapse tool calls and their output |
