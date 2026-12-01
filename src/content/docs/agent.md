---
title: Work with the agent
description: Choose a model, steer the agent while it works, set how much it asks before acting and manage sessions and context.
group: Guides
order: 10
label: Work with the agent
sources: ["README.md", "docs/agent-integration.md", "src/application.ts", "src/auth.ts", "src/arguments.ts", "src/sessions.ts", "src/integration/interaction.ts", "src/integration/extension.ts", "src/integration/compaction.txt", "src/integration/default-extensions.ts"]
---

Kinex is built on the [Pi](https://pi.dev) coding agent (v1.6.0), so there is nothing extra to install. Pi provides model connections, the conversation loop, sessions, compaction and the everyday coding tools; Kinex adds devices, graphs, skills, approvals and recording.

## Choosing a model

The agent's model is the LLM that reads your requests and decides what to do. It is separate from the vision and policy models your robot uses, which run as [model devices](/docs/models/). Device commands such as `/ping` and `/exec` need no model at all.

```text
/login              # connect a provider with OAuth or an API key
/model              # pick a model
/thinking high      # set reasoning effort
```

Or from the shell:

```sh
kinex --model provider/model
kinex --model sonnet --provider anthropic     # match a model within one provider
kinex --thinking xhigh                        # off, minimal, low, medium, high, xhigh or max
```

### Local or custom models

To use a self-hosted model, add it to `~/.config/kinex/agent/models.json` and select `local/your-model-name` with `/model`:

```json
{
  "providers": {
    "local": {
      "api": "openai-completions",
      "baseUrl": "http://localhost:11434/v1",
      "apiKey": "local",
      "models": [{ "id": "your-model-name" }]
    }
  }
}
```

Credentials live in `~/.local/share/kinex/agent/auth.json`. Keep API keys for hosted [model devices](/docs/models/) in environment variables, never in device profiles.

## Talking to the agent

While the agent is working, you can steer or interrupt it:

| Key | Effect |
| --- | --- |
| Type and press Enter | Steer the current turn with new instructions |
| **Alt+Enter** | Queue a follow-up for when the agent finishes |
| **Escape** | Interrupt the agent's response (use `/stop` to stop the robot too) |
| **Ctrl+O** | Expand tool calls to inspect source, output and returned images |

Kinex bundles three Pi extensions: [pi-web-search](https://www.npmjs.com/package/pi-web-search) for web search, [pi-btw](https://www.npmjs.com/package/pi-btw) for side questions without touching devices, and [pi-subagents](https://www.npmjs.com/package/pi-subagents) for background workers in [self-improvement](/docs/self-improvement/) (kept hidden until a run starts, or opened with `KINEX_SUBAGENTS=on`). See [Extend with plugins](/docs/plugins/) to add more.

## Approval modes

Before the agent reads a device, runs a graph or runs a shell command, Kinex checks whether it needs your approval:

| Mode | The agent's tool calls | The agent's questions to you |
| --- | --- | --- |
| `ask` (default) | Follow your [permission rules](/docs/workspace/#permissions), prompting when required | You answer them |
| `auto` | Ordinary calls allowed; `unattended` asks once | You answer them |
| `yolo` | All allowed | Answered automatically with "keep going" |

Switch with `/mode` (or `kinex --auto` / `kinex --yolo`). When prompted, you can **allow once**, **allow for the session** or **deny** (which halts the rest of that turn).

- **Unattended runs.** Background workflows such as [self-improvement](/docs/self-improvement/) ask once for `unattended` permission in both `ask` and `auto` modes, moving an `ask` session to `auto` once approved.
- **Headless scripts.** Without a terminal, `ask` denies any call that would prompt; configure explicit rules in `kinex.json` or pass `--auto` / `--yolo`.

## Sessions

A **session** is one conversation (`~/.local/share/kinex/agent/sessions/`), separate from the `.kinex/` **workspace** that holds your devices, programs, skills and recordings.

```sh
kinex --continue              # latest session in this workspace (-c)
kinex --resume                # pick from a list (-r)
kinex --session 3f2a          # open by ID prefix
```

Inside Kinex, `/new` starts a fresh session, `/resume` switches to another, and `/tree` or `/fork` branches from an earlier message.

- **Same workspace.** Switching sessions (`/new`, `/resume`, `/fork`) keeps loaded devices connected, cancels in-flight calls, resets session grants and finalizes any active recording.
- **Quit or workspace change.** Stops the nodes Kinex started; external stacks such as a simulator or your robot's own ROS 2 drivers keep running.

## Context and export

Long sessions compact with `/compact [instructions]`. Kinex preserves device names, calibration state and unverified motion in the summary and restores its robotics context afterwards; the agent still reads fresh sensor data whenever current state matters.

Save a conversation with `/export [path]` or `kinex --export session.jsonl [out.html]`. To record sensor streams and commands rather than the chat, use [Record data](/docs/recording/).
