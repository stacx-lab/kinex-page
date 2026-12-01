---
title: Extend Kinex and connect external agents
description: Install Pi packages into Kinex, or run Kinex inside external coding agents such as Pi, Claude Code and Codex.
group: Guides
order: 80
label: Extend with plugins
sources: ["README.md", "src/cli.ts", "src/packages.ts", "src/integration/default-extensions.ts", "packages/setup/README.md", "docs/overview.md", "docs/distribution.md"]
---

Plugins work in two directions:

- **Into Kinex.** Built on [Pi](https://pi.dev), Kinex runs packages from [pi.dev/packages](https://pi.dev/packages): extensions, skills, prompt templates and themes.
- **Out of Kinex.** Kinex's robotics runtime is packaged as plugins and Model Context Protocol (MCP) adapters so you can drive devices, graphs and skills from Pi, Claude Code or Codex.

## Installing Pi packages

Kinex bundles [pi-web-search](https://www.npmjs.com/package/pi-web-search), [pi-btw](https://www.npmjs.com/package/pi-btw) and [pi-subagents](https://www.npmjs.com/package/pi-subagents) (opened on demand for [self-improvement](/docs/self-improvement/), or when installed explicitly). Manage packages from npm, Git or a local path:

```sh
kinex install npm:pi-web-search         # replace the bundled copy with your own
kinex install ./my-pi-package -l        # install for this project only
kinex list                              # list installed and bundled packages
kinex update --extensions               # update installed packages, keeping pins
kinex remove npm:pi-web-search          # remove; the bundled copy takes over again
```

**Restart Kinex** after installing, updating or removing packages.

## Using Kinex from other harnesses

The [kinex-plugins](https://github.com/stacx-lab/kinex-plugins) repository brings Kinex's devices, graphs, skills, onboarding and calibration into **Pi, Claude Code and Codex**, while your host keeps its own coding tools, sessions and approvals.

### Installing a plugin

Requires Linux or macOS, Node.js ≥ 22.19, your host CLI and [Pixi](https://pixi.sh) for [Kinex Python](/docs/workspace/#kinex-python):

```sh
git clone https://github.com/stacx-lab/kinex-plugins.git
cd kinex-plugins
npm ci
npm run build
npm run install-plugins -- --host claude   # pi, claude, codex or all
```

Keep the checkout in place; run `npm run update` inside it after closing active sessions to upgrade.

### Using it

Open your robot workspace and start your host:

```sh
cd /path/to/robot-workspace
export KINEX_WORKSPACE="$PWD"
# Launch pi, claude or codex
```

| Action | Pi | Claude Code or Codex |
| --- | --- | --- |
| Start robotics and load configured devices | `/kinex-start` | “Start Kinex” |
| Show versions, permission mode and recordings | `/kinex-status` | “Show Kinex status” |
| Cancel work, finalize recordings and release devices | `/kinex-end` | “End Kinex” |

- **Host approvals.** Your host handles tool approvals by default, while explicit `allow`, `ask` and `deny` rules in `.kinex/kinex.json` still apply.
- **Opt-in recording.** Pass `--kinex-recording` to Pi, or `--enable-recording` to the MCP server args in Claude Code or Codex.

## Building your own integration

To embed Kinex in a custom host, compose `@kinex/core`, `@kinex/setup` and `@kinex/self-improve` directly — none of them depend on a UI:

```ts
import { createKinexRuntime } from "@kinex/core"
import { coreContribution, composeContributions } from "@kinex/core/integration"
import { createKinexSetup, setupContribution, setupLibRoots, setupSkillRoots, setupToolNames } from "@kinex/setup"
import { selfImproveContribution, selfImproveToolNames } from "@kinex/self-improve"

const runtime = createKinexRuntime({
  directory: process.cwd(),
  builtinSkillRoots: setupSkillRoots,
  builtinLibRoots: setupLibRoots,
  reservedToolNames: [...setupToolNames, ...selfImproveToolNames],
  host: { ask: async request => { /* authorize or throw */ } },
})
const setup = createKinexSetup(runtime)
const capabilities = composeContributions([
  coreContribution(runtime),
  setupContribution(setup),
  selfImproveContribution(runtime),
])
try {
  const tools = await capabilities.tools.list()
  const skills = await capabilities.skills.list()
  // Register tools, skills and capabilities.commands with your host.
} finally {
  await runtime.dispose()
}
```

See the [core README](https://github.com/stacx-lab/kinex/blob/main/packages/core/README.md) and [setup README](https://github.com/stacx-lab/kinex/blob/main/packages/setup/README.md) for the full host interface.
