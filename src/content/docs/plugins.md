---
title: Plugin system
description: Kinex is built on Pi, so Pi packages install into it natively; Kinex also runs as a plugin inside Pi, Claude Code and Codex, or embedded in your own host.
group: Guides
order: 80
label: Plugin system
sources: ["README.md", "src/cli.ts", "src/packages.ts", "src/integration/default-extensions.ts", "packages/setup/README.md", "docs/overview.md", "docs/distribution.md"]
---

Kinex's plugin system works in two directions:

- **Into Kinex.** Kinex is built on Pi, so any Pi package installs into it natively.
- **Out of Kinex.** Kinex's devices, programs and skills run as a plugin inside Pi, Claude Code and Codex, which keep their own coding tools, sessions and approvals.

## Installing Pi packages

Kinex is built on [Pi](https://pi.dev): Pi's SDKs provide its model integrations, coding tools, agent loop and terminal UI. A [Pi package](https://pi.dev/packages), whether an extension, skill, prompt template or theme, therefore installs into Kinex as it does into Pi, with no adapter. Kinex bundles two, [pi-web-search](https://www.npmjs.com/package/pi-web-search) and [pi-btw](https://www.npmjs.com/package/pi-btw).

Install a package from npm, Git or a local folder, for your user or, with `-l`, for this project only:

```sh
kinex install npm:pi-web-search                   # from npm, optionally pinned as npm:name@version
kinex install git:github.com/owner/repo@v1.2.0    # from Git, optionally pinned to a ref
kinex install ./my-pi-package -l                  # a local folder, for this project only
kinex list                                        # installed and bundled packages
kinex update --extensions                         # update installed packages, keeping pins
kinex remove npm:pi-web-search                    # remove; a bundled copy takes over again
```

**Restart Kinex** after installing, updating or removing packages.

## Using Kinex from other harnesses

The [kinex-plugins](https://github.com/stacx-lab/kinex-plugins) repository packages Kinex's robotics runtime as a plugin for **Pi, Claude Code and Codex**, through a shared MCP server. You don't need the standalone Kinex app: the plugin starts the runtime when you ask for it.

### 1. Build the plugins

Requires Linux or macOS, Node.js 22.22.2 or later, your host's CLI and [Pixi](https://pixi.sh) for [Kinex Python](/docs/workspace/#kinex-python). Keep the checkout in place, since installed plugins run its built files:

```sh
git clone https://github.com/stacx-lab/kinex-plugins.git
cd kinex-plugins
nvm use                   # the Node version in .nvmrc
npm ci
npm run build
export KINEX_SOURCE="$PWD"
```

### 2. Install into your host

For **Pi**, install the local package:

```sh
pi install "$KINEX_SOURCE/packages/pi"
```

For **Claude Code** and **Codex**, make a local marketplace copy whose MCP configuration points at the server you just built:

```sh
export KINEX_LOCAL="$HOME/.local/share/kinex-plugins-marketplace"
mkdir -p "$KINEX_LOCAL"
cp -R .agents .claude-plugin plugins "$KINEX_LOCAL/"
```

Write this configuration, with absolute paths to your Node binary and the checkout, to both `plugins/kinex/.mcp.json` and `plugins/kinex/mcp.json` in that copy:

```json
{
  "mcpServers": {
    "kinex": {
      "command": "/path/to/node",
      "args": ["/path/to/kinex-plugins/packages/mcp/bin/kinex-mcp.mjs", "serve", "--permission-mode", "host"]
    }
  }
}
```

Then add the marketplace and install the plugin:

```sh
claude plugin marketplace add "$KINEX_LOCAL" && claude plugin install kinex@kinex-plugins   # Claude Code
codex plugin marketplace add "$KINEX_LOCAL" && codex plugin add kinex@kinex-plugins        # Codex
```

The [kinex-plugins README](https://github.com/stacx-lab/kinex-plugins#claude-code-and-codex) has a script that writes both files.

### 3. Start a session

Open your robot workspace and start your host:

```sh
cd /path/to/robot-workspace
export KINEX_WORKSPACE="$PWD"
# Launch pi, claude or codex
```

The plugin starts inactive, so robotics begins only when you ask:

| Action | Pi | Claude Code or Codex |
| --- | --- | --- |
| Start robotics and load configured devices | `/kinex-start` | “Start Kinex” |
| Show versions, permission mode and recordings | `/kinex-status` | “Show Kinex status” |
| Cancel work, finalize recordings and release devices | `/kinex-end` | “End Kinex” |

- **Host approvals.** Your host approves tool calls, so Kinex asks nothing twice; explicit `allow`, `ask` and `deny` rules in `.kinex/kinex.json` still apply. For Kinex's own approval dialogs, launch `pi --kinex-permission-mode kinex`, or use `--permission-mode kinex` in the MCP configuration.
- **Opt-in recording.** Pass `--kinex-recording` to Pi, or add `--enable-recording` to the MCP server's `args`.
- **Updating.** End Kinex and close the host, then run `git pull --ff-only`, `npm ci` and `npm run build` in the checkout. Pi picks up the build on its next start; for Claude Code and Codex, redo the marketplace copy and reinstall the plugin.

## Building your own integration

To embed Kinex in a custom host, compose `@kinex/core` and `@kinex/setup` directly — neither depends on a UI:

```ts
import { createKinexRuntime } from "@kinex/core"
import { coreContribution, composeContributions } from "@kinex/core/integration"
import { createKinexSetup, setupContribution, setupLibRoots, setupSkillRoots, setupToolNames } from "@kinex/setup"

const runtime = createKinexRuntime({
  directory: process.cwd(),
  builtinSkillRoots: setupSkillRoots,
  builtinLibRoots: setupLibRoots,
  reservedToolNames: setupToolNames,
  host: { ask: async request => { /* authorize or throw */ } },
})
const setup = createKinexSetup(runtime)
const capabilities = composeContributions([coreContribution(runtime), setupContribution(setup)])
try {
  const tools = await capabilities.tools.list()
  const skills = await capabilities.skills.list()
  // Register tools, skills and capabilities.commands with your host.
} finally {
  await runtime.dispose()
}
```

See the [core README](https://github.com/stacx-lab/kinex/blob/main/packages/core/README.md) and [setup README](https://github.com/stacx-lab/kinex/blob/main/packages/setup/README.md) for the full host interface.
