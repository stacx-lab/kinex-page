---
title: Kinex CLI reference
description: Every `kinex` shell command, option and environment variable.
group: Reference
order: 10
label: Kinex CLI
sources: ["src/cli.ts", "src/arguments.ts", "src/packages.ts", "src/settings.ts", "src/application.ts", "docs/commands.md", "docs/distribution.md", "install.sh", "src/upgrade.ts", "README.md"]
---

Kinex's command line follows the Pi coding agent it is built on, with robotics options added and unsupported Pi flags rejected. For commands typed inside a session, see [Kinex slash commands](/docs/slash-commands/); for the benchmark simulator runner, see [Kinex-Sim CLI](/docs/kinex-sim/).

## Commands

| Command | Does |
| --- | --- |
| `kinex ["prompt" ...]` | Start an interactive session, optionally sending prompts right away |
| `kinex run "prompt"` | Run one task without the TUI and print the final reply (same as `-p`). A slash command works as the prompt and needs no model. |
| `kinex --export <session.jsonl> [output.html]` | Turn a saved session into HTML without starting a model |
| `kinex install <source> [-l]` | Install a Pi package (`npm:`, `git:` or a local path); `-l`/`--local` installs for this project only |
| `kinex remove <source> [-l\|--local]` | Remove a package (alias: `uninstall`) |
| `kinex list` | List installed and bundled packages |
| `kinex update` | Update Kinex and its bundled Pi SDK (same as `--self`) |
| `kinex update --extensions` | Update installed packages, keeping version pins |
| `kinex update <source>` | Update one package |
| `kinex update --all` | Update Kinex, then all packages |

## Options

### Running

| Option | Does |
| --- | --- |
| `-p`, `--print` | Run without the TUI and print the final reply. Implied when input or output isn't a terminal. |
| `--mode text\|json` | Print the final text (default) or stream every event as JSON lines. `json` implies `-p`. |

### Sessions

| Option | Does |
| --- | --- |
| `-c`, `--continue` | Continue the most recent session in this workspace |
| `-r`, `--resume` | Choose a saved session from a list (needs a terminal) |
| `--session <id\|path>` | Open a specific session by ID, ID prefix or file path |

### Model

| Option | Does |
| --- | --- |
| `--model <pattern>` | Choose the model as `provider/model` or a name pattern |
| `--provider <name>` | Only match models from this provider (use with `--model`) |
| `--thinking <level>` | Reasoning effort: `off`, `minimal`, `low`, `medium`, `high`, `xhigh` or `max` |

### Approvals

| Option | Does |
| --- | --- |
| `--auto` | Allow ordinary tool calls; still prompts for questions and `unattended` background runs |
| `--yolo` | Allow all tool calls including `unattended`, and answer agent questions automatically |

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
| `KINEX_CONFIG_DIR` | Global configuration, skills and library directory | `~/.config/kinex` |
| `KINEX_DATA_DIR` | Saved sessions, credentials and installer files | `~/.local/share/kinex` |
| `KINEX_SUBAGENTS` | Set to `on` to load `pi-subagents` from session start | on demand |
| `PI_OFFLINE` | Set to `1` or `true` to disable package updates | unset |

Model provider API keys follow your configured providers in `/login`.

## Examples

```sh
kinex "Inspect the workspace"                                       # start a session with a first prompt
kinex run "/ping all"                                               # run a slash command and exit
kinex run '/exec .kinex/programs/home.py speed=0.3'                 # run a saved program, no model
kinex -p --mode json "Describe the scene" > events.jsonl
kinex -c --model provider/model                                     # continue with a different model
kinex -p --record "arm=10 cam.color=10 cam.depth=2" "Pick the mug"  # scripted run, recorded
kinex --export session.jsonl out.html
kinex update --all
```

## Install and update

Install or reinstall with:

```sh
curl -fsSL https://raw.githubusercontent.com/stacx-lab/kinex/main/install.sh | bash
```

The installer:

- uses your existing Node.js ≥ 22.19 and npm, or asks before installing them;
- verifies the downloaded release against published checksums;
- installs into `~/.local/share/kinex/install` and links `~/.local/bin/kinex`;
- asks before adding `~/.local/bin` to `PATH`;
- refuses to overwrite or shadow a `kinex` binary it didn't install.

Install [Pixi](https://pixi.sh) separately before Kinex builds its ROS Python environment; see [Kinex Python](/docs/workspace/#kinex-python). `kinex update` upgrades installer and npm installs without rewriting device nodes, library modules or skills in your workspaces.

### Build from source

```sh
git clone https://github.com/stacx-lab/kinex.git
cd kinex
npm ci
npm run build
npm run dev          # run Kinex from source
```

To run the test suite (requires Node.js ≥ 22.19, Python 3 and Linux or macOS):

```sh
python3 -m pip install -r packages/core/test/requirements.txt -r packages/setup/test/requirements.txt
npm run check
```

See [AGENTS.md](https://github.com/stacx-lab/kinex/blob/main/AGENTS.md) for contribution guidelines.
