---
title: Kinex CLI reference
description: Every `kinex` shell command, option and environment variable.
group: Reference
order: 10
label: Kinex CLI
sources: ["src/cli.ts", "src/arguments.ts", "src/packages.ts", "src/campaign/", "docs/code-as-policy.md", "src/settings.ts", "src/application.ts", "docs/commands.md", "docs/distribution.md", "install.sh", "src/upgrade.ts", "README.md"]
---

Kinex's command line follows the Pi coding agent it is built on, with robotics options added and unsupported Pi flags rejected. For commands typed inside a session, see [Kinex slash commands](/docs/slash-commands/); for the benchmark simulator runner, see [Kinex-Sim CLI](/docs/kinex-sim/).

## Commands

| Command | Does |
| --- | --- |
| `kinex ["prompt" ...]` | Start an interactive session, optionally sending prompts right away |
| `kinex run "prompt"` | Run one task without the TUI and print the final reply (same as `-p`). A direct command such as `/ping all` or `/exec` works as the prompt and needs no model; `/register`, `/onboarding` and `/calibrate` still hand their workflow to the model. |
| `kinex --export <session.jsonl> [output.html]` | Turn a saved session into HTML without starting a model |
| `kinex install <source> [-l]` | Install a Pi package (`npm:`, `git:` or a local path); `-l`/`--local` installs for this project only |
| `kinex remove <source> [-l\|--local]` | Remove a package (alias: `uninstall`) |
| `kinex list` | List installed and bundled packages |
| `kinex update` | Update Kinex and its bundled Pi SDK (same as `--self`) |
| `kinex update --extensions` | Update installed packages, keeping version pins |
| `kinex update <source>` | Update one package |
| `kinex update --all` | Update Kinex, then all packages |
| `kinex code-as-skill run <campaign.json>` | Run a [Code-as-Skill campaign](/docs/run-self-improvement/#code-as-skill) until it ends; run it again to continue |
| `kinex code-as-skill status` | Tasks solved, episodes, cost and library versions of this workspace's campaign |
| `kinex code-as-skill stop [--jobs]` | Stop the campaign's driver; with `--jobs`, its trials and distillation sessions too |
| `kinex code-as-skill install <version> [--task <id>]` | Install a distilled version's `skills/` and `lib/` into `.kinex/` |
| `kinex code-as-skill check <library>` | Check a library the way a campaign does before publishing it. Add `--tasks <campaign.json>` to check it against that campaign's tasks, and `--python <dir>` to load it in the workers' Python environment. |
| `kinex code-as-policy run <campaign.json>` | Run a [Code-as-Policy campaign](/docs/run-self-improvement/#code-as-policy) for one task until it ends; run it again to continue |
| `kinex code-as-policy status` | The campaign's programs in rank with their episodes, its trials and its cost |
| `kinex code-as-policy stop [--jobs]` | Stop the campaign's driver; with `--jobs`, its trials and evaluations too |
| `kinex code-as-policy install P<n>` | Install a program's `programs/`, `lib/`, `skills/` and `memos/` into `.kinex/` |

## Options

### Running

| Option | Does |
| --- | --- |
| `-p`, `--print` | Run without the TUI and print the final reply. Implied when input or output isn't a terminal. |
| `--mode text\|json` | Print the final text (default) or stream every event as JSON lines. `json` implies `-p`. |

### Sessions

| Option | Does |
| --- | --- |
| `-c`, `--continue` | Continue the most recent session started in this folder |
| `-r`, `--resume` | Choose a saved session from a list (needs a terminal) |
| `--session <id\|path>` | Open a specific session by ID, ID prefix or file path |

### Model

| Option | Does |
| --- | --- |
| `--model <pattern>` | Choose the model as `provider/model` or a name pattern. A `:<level>` suffix, as in `provider/model:high`, sets the reasoning effort; `--thinking` overrides it. |
| `--provider <name>` | Only match models from this provider (use with `--model`) |
| `--thinking <level>` | Reasoning effort: `off`, `minimal`, `low`, `medium`, `high`, `xhigh` or `max` |

### Approvals

| Option | Does |
| --- | --- |
| `--auto` | Allow every tool call; you still answer the agent's questions |
| `--yolo` | Allow every tool call and answer the agent's questions automatically |

`--auto` and `--yolo` cannot be combined. See [Approval modes](/docs/agent/#approval-modes).

### Recording

| Option | Does |
| --- | --- |
| `--record "<specs>"` | Record devices or operations during a `-p` run (`<device>=<Hz>` or `<device>.<op>=<Hz>[:video\|:bag]`) |
| `--enable-recording` | Let the agent start and stop recordings itself |

See [Record data](/docs/recording/) for per-operation rates and video vs MCAP bag storage.

### Other

| Option | Does |
| --- | --- |
| `-h`, `--help` | Show help |
| `-v`, `--version` | Show the version |

## Input and prompts

- **Piped text.** Standard input piped into `kinex` is prepended to the first prompt.
- **Leading dashes.** Put `--` before a prompt that starts with `-` so it isn't parsed as an option.
- **Strict flags.** Unknown options are rejected; Pi's RPC mode, `@file` attachments and advanced resource flags aren't supported.

## Environment variables

| Variable | Meaning | Default |
| --- | --- | --- |
| `KINEX_CONFIG_DIR` | Global configuration, skills and library directory | `$XDG_CONFIG_HOME/kinex`, else `~/.config/kinex` |
| `KINEX_DATA_DIR` | Saved sessions, credentials and installer files | `$XDG_DATA_HOME/kinex`, else `~/.local/share/kinex` |
| `PI_OFFLINE` | Set to `1` or `true` to block package updates; updating Kinex itself still works | unset |

Model provider API keys follow your configured providers in `/login`.

## Examples

```sh
kinex "Inspect the workspace"                                       # start a session with a first prompt
kinex run "/ping all"                                               # run a slash command and exit
kinex run '/exec .kinex/programs/home.py speed=0.3'                 # run a saved program, no model
kinex -p --mode json "Describe the scene" > events.jsonl
kinex -c --model provider/model                                     # continue with a different model
kinex -p --record "arm=10 cam.image=10 cam.depth=2" "Pick the mug"  # scripted run, recorded
kinex --export session.jsonl out.html
kinex update --all
```

## Install and update

Install or reinstall with:

```sh
curl -fsSL https://raw.githubusercontent.com/stacx-lab/kinex/main/install.sh | bash
```

The installer runs on Linux and macOS and needs `curl`. It:

- uses your existing Node.js ≥ 22.19 and npm, or asks before installing them (run without a terminal, it can't ask, so a missing Node.js is an error);
- verifies the downloaded release against published checksums;
- installs into `install/` under `KINEX_DATA_DIR` (by default `~/.local/share/kinex/install`) and writes a `~/.local/bin/kinex` launcher;
- asks before adding `~/.local/bin` to `PATH`;
- refuses to overwrite or shadow a `kinex` it didn't install.

Workspaces also need [Pixi](https://pixi.sh) for the ROS providers of [Kinex Python](/docs/workspace/#kinex-python), or [uv](https://docs.astral.sh/uv/) for the plain-Python `uv` provider. `kinex update` moves an installer or npm install to the latest release, never to an older one, and leaves the device nodes, library modules and skills in your workspaces as they are.

### Build from source

```sh
git clone https://github.com/stacx-lab/kinex.git
cd kinex
npm ci
npm run build
npm run dev          # run Kinex from source
```

`kinex update` doesn't update a source checkout: pull it, then run `npm ci` and `npm run build` again. Tests and contribution guidelines are in [AGENTS.md](https://github.com/stacx-lab/kinex/blob/main/AGENTS.md).
