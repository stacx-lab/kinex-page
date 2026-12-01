---
title: Troubleshooting
description: Fixes for common problems with installation, models, approvals, devices, simulators, self-improvement and programs.
group: Reference
order: 60
sources: ["install.sh", "src/cli.ts", "src/arguments.ts", "src/auth.ts", "docs/overview.md", "docs/devices.md", "docs/communication.md", "docs/setup.md", "packages/core/README.md", "packages/core/src/tool/exec.txt", "kinex-sim: docs/README.md"]
---

Start by checking the installed version and live workspace status:

```sh
kinex --version
kinex run "/devices"
kinex run "/ping all"
```

## Installation and startup

| Problem | Fix |
| --- | --- |
| `kinex: command not found` | Add `~/.local/bin` to `PATH` using the export line printed by the installer. |
| `Another Kinex is on PATH` | Another `kinex` precedes `~/.local/bin` on `PATH`. Run `kinex update` on that install or remove it and rerun the installer. |
| `Refusing to replace ~/.local/bin/kinex` | Move aside the non-installer file at `~/.local/bin/kinex`, then reinstall. |
| Syntax errors on start | Kinex requires Node.js ≥ 22.19; rerun the installer to provision a compatible runtime. |
| `Unsupported option` | Check `kinex --help` for supported flags; unsupported Pi flags are rejected. |
| `--resume requires a terminal` | Use `--continue` or `--session <id>` in non-interactive scripts. |
| `AuthPathConflict` | Merge `~/.config/kinex/agent/auth.json` into `~/.local/share/kinex/agent/auth.json`, delete the former and restart. |

## Models and approvals

| Problem | Fix |
| --- | --- |
| Model not found | Check exact model IDs with `/model`; `--provider` must be paired with `--model`. |
| Authentication errors | Re-run `/login` or verify the provider's API key environment variable. |
| Local model doesn't respond | Start the local inference server before launching Kinex or loading its model device. |
| Calls denied in scripted runs | Non-interactive `ask` mode denies unapproved tools; grant [permissions](/docs/workspace/#permissions) in `kinex.json` or pass `--auto`. |
| Self-improvement refuses to start | Install Bubblewrap (`bwrap`) or rootless Docker for worker sandboxes, and approve the `unattended` prompt. |

## Devices

| Problem | Fix |
| --- | --- |
| `device "x" is unloaded` | Run `/load x`. |
| Device never becomes ready | Check `/ping x`, verify the external ROS stack shares `domain_id` and node dependencies exist, then `/unload x` and `/load x`. |
| Loaded, but not responding | `loaded` means configured to connect, not healthy; inspect `/ping x` and reload. |
| Profile or node edit has no effect | Run `/unload x` followed by `/load x`. |
| Frame lookup fails | Either a device is unloaded, a dynamic frame hasn't published yet or a mount is still `"???"` and needs [calibration](/docs/onboarding/#calibration). |
| `No robot is configured` | Run `kinex` inside a directory with `.kinex/workspace.yaml` or create one with `/onboarding`. |
| Wrong devices appear | A nearer `.kinex/` folder in a subdirectory is shadowing the parent workspace. |

## Simulators

| Problem | Fix |
| --- | --- |
| Simulator devices don't respond | Pass matching `--domain-id` values to `kinex-sim setup` and `kinex-sim launch`, then `/unload all` and `/load all`. |
| Devices don't match the running task | Export a fresh workspace matching the active task, `--seed` and `--config` via `kinex-sim setup`. |
| `OperationError` during `world.wait` | Either a topic command was out of bounds or the episode ended (`timeout`, `success` or `failure`); check `error.response.message` and launch a new run for a fresh episode. |
| World time never advances | In `--execution-mode stepped`, simulation advances only during `await world.wait(...)`, `world.rate(...)` or `await goal`. |
| Isaac Sim launch times out | Pass `--timeout 1800` on first launch of `robodojo`, `behavior` or `handson` while shaders compile. |

## Programs

| Problem | Fix |
| --- | --- |
| `Install Pixi to prepare…` | Install [Pixi](https://pixi.sh) on Linux x86-64 before building ROS [Kinex Python](/docs/workspace/#kinex-python). |
| First program takes several minutes | Kinex is building `.kinex/python/`; subsequent runs reuse the warm environment. |
| Wrong ROS distribution | Set `python.provider` to `ros-jazzy` or `ros-humble` in `.kinex/kinex.json` to trigger a rebuild. |
| Program returns `null` | Call `finish(result)` from `main()` before returning. |
| Camera images aren't shown to the agent | Attach images via `finish(result, file=[...])`; printing paths does not attach files. |
| Program times out at 120 s | Pass a larger `timeout_s` to `exec` or split long workflows into stages. |
| Motion continues after a program exits | Normal completion leaves controllers active; call the device's `stop` service to settle at rest, or run `/stop`. |
| Stale skill or library behavior after update | A copy in `.kinex/skills/` or `.kinex/lib/` overrides built-ins; update or remove the local override. |

## Reporting an issue

Open an issue at [stacx-lab/kinex](https://github.com/stacx-lab/kinex/issues) with:

- `kinex --version`, OS, Node.js version and `python.provider`;
- the exact command, expected behavior and full error message;
- whether you are running against real hardware or `kinex-sim`.

Strip credentials and private camera images before posting.
