---
title: Kinex slash commands
description: The commands you type inside a Kinex session and the keys that go with them.
group: Reference
order: 20
label: Kinex slash commands
sources: ["docs/commands.md", "packages/core/src/commands.ts", "packages/setup/src/integration.ts", "src/integration/commands.ts", "src/integration/extension.ts"]
---

Type `/` in a session to search every command. Tab completes device names after `/load`, `/unload`, `/ping`, `/stop` and `/unregister`, and model names after `/subagent`. Device, program and recording commands run immediately without the model, and all of them except `/unregister`, which asks you to confirm, also work from the shell (`kinex run "/ping all"`). `/register`, `/onboarding` and `/calibrate` hand guided workflows to the agent instead.

## Devices

| Command | Does |
| --- | --- |
| `/devices` | List devices and whether each is set to load |
| `/load <device\|all>` | Connect a device, starting the nodes it declares, and wait until it is ready. The device stays set to load in later sessions. |
| `/unload <device\|all>` | Disconnect a device, release its resources and stop loading it in later sessions |
| `/ping <device\|all>` | Check live status without starting anything; `all` covers the loaded devices |
| `/stop [device]` | Stop at once: interrupt the agent's response, stop motion and cancel the programs commanding it |
| `/register <type-or-template>` | Have the agent set up a new device of this type or template; it stays unloaded |
| `/unregister <device>` | After confirmation, unload a device and delete its profile, node and local files |

To restart a device after editing its profile or node, run `/unload` and then `/load`.

## Programs

| Command | Does |
| --- | --- |
| `/exec [--timeout <seconds>] <file.py> [name=value ...]` | Run a saved program without the model, with 120 s of wall time unless `--timeout` gives more. Values are JSON when they parse, else text; one JSON object can replace the pairs. |
| `/lib [module[.function]]` | Browse the function library: modules, a module's functions or one signature |
| `/visualize <target> [output.html]` | Render a program (`file.py` or `file.py:function`) or a library function (`module.function`) as an HTML flow chart |

While the agent is idle, Escape cancels a running command such as `/exec`; a cancelled program stops the devices it commanded. See [Save programs](/docs/programs/).

## Recording

| Command | Does |
| --- | --- |
| `/record start <specs> [instruction]` | Start recording whole devices (`device=Hz`) or single operations (`device.op=Hz`, stored as `:video` or `:bag`) at the given rates |
| `/record snap <device ...> [note]` | Save one snapshot; during a recording, also mark the moment |
| `/record status` | Show the active recording and summaries of recent ones (bare `/record` does the same) |
| `/record stop [success\|failure\|partial] [note]` | Stop and save with an optional outcome |

Add `--verbose` after the action, as in `/record status --verbose`, to include empty fields. See [Record data](/docs/recording/).

## Setup

| Command | Does |
| --- | --- |
| `/onboarding [description]` | Set the robot up for a task: devices, checks and required calibration |
| `/calibrate [scope]` | Calibrate what you describe or continue the current calibration plan |

See [Onboard & calibrate](/docs/onboarding/).

## Agent and sessions

`/mode` and `/subagent` are Kinex's own, `/btw` comes from the bundled pi-btw package, and the rest come from Pi. See [Work with the agent](/docs/agent/).

| Command | Does |
| --- | --- |
| `/mode [ask\|auto\|yolo]` | Choose how much the agent asks before acting; bare `/mode` opens a picker |
| `/subagent [<provider/model> [thinking] \| session]` | Show or choose the model that [subagents in programs](/docs/python-api/#program) use; `session` returns to the session's model. The choice is kept across sessions and workspaces. |
| `/btw <question>` | Ask a side question in a separate thread while the agent keeps working (alias `/side`); `/btw:ask` keeps it read-only |
| `/login`, `/logout` | Connect or disconnect a model provider |
| `/model`, `/thinking` | Choose the model and its reasoning effort |
| `/scoped-models` | Choose the models that Ctrl+P cycles through |
| `/new`, `/resume` | Start a new session or switch to a saved one |
| `/tree`, `/fork`, `/clone` | Browse branches, branch from an earlier message or copy the session |
| `/name`, `/session` | Name the session or show its details |
| `/compact [instructions]` | Summarize the conversation to free up context |
| `/export [path]`, `/import <file>` | Save the session as HTML or JSONL, or import a JSONL session |
| `/share` | Share the session as a Radius artifact or GitHub gist |
| `/copy` | Copy the agent's last reply |
| `/settings`, `/hotkeys` | Open preferences or list keyboard shortcuts |
| `/reload` | Reload extensions, skills, prompts, themes, key bindings and context files. Devices stay loaded. |
| `/quit` | Exit Kinex |

Starting, switching or reloading a session (`/new`, `/resume`, `/fork`, `/clone`, `/reload`) ends an active recording. Installed packages can add commands of their own. Start a line with `!` to run a shell command and show its output to the agent, or with `!!` to keep the output out of its context.

## Keys

| Key | Does |
| --- | --- |
| Enter | Send, or steer the agent while it is working |
| Shift+Enter | Insert a new line |
| Alt+Enter | Queue a follow-up for when the agent finishes; Alt+Up brings queued messages back |
| Escape | Interrupt the agent or cancel a running command. Use `/stop` to stop the robot too. |
| Shift+Tab | Cycle the reasoning effort |
| Ctrl+P, Ctrl+L | Cycle to the next model, or open the model selector |
| Ctrl+O | Expand or collapse tool calls and their output |
| Ctrl+T | Show or hide thinking blocks |
| Ctrl+G | Write the message in your external editor |
| Ctrl+V | Paste an image, files or text |
| Ctrl+C, Ctrl+D | Clear the editor; Ctrl+D on an empty editor exits |

`/hotkeys` lists every binding, including ones you have changed.
