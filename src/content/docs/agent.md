---
title: Work with the agent
description: Choose a model, set how much the agent asks before acting, and manage sessions, context and exports.
group: Guides
order: 10
label: Work with the agent
sources: ["README.md", "docs/agent-integration.md", "src/application.ts", "src/auth.ts", "src/arguments.ts", "src/sessions.ts", "src/integration/interaction.ts", "src/integration/extension.ts", "src/integration/compaction.txt"]
---

Kinex is built on the [Pi](https://pi.dev) coding agent, so there is nothing extra to install. Pi provides model connections, the conversation loop, sessions, compaction and the everyday coding tools; Kinex adds devices, program execution, skills, approvals and recording.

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

## Approval modes

Before the agent loads a device, runs a program or runs a shell command, Kinex checks whether it needs your approval:

| Mode | The agent's tool calls | The agent's questions to you |
| --- | --- | --- |
| `ask` (default) | Follow your [permission rules](/docs/workspace/#permissions), prompting when required | You answer them |
| `auto` | All allowed | You answer them |
| `yolo` | All allowed | Answered automatically with "keep going" |

Switch with `/mode` (or `kinex --auto` / `kinex --yolo`); switching clears what you allowed for the session and cancels Kinex tool calls in progress. When prompted, you can **allow once**, **allow for the session** or **deny** (which halts the rest of that turn).

- **Rules hold only in `ask`.** `auto` and `yolo` allow every call without reading `kinex.json`, so a `deny` rule there has no effect.
- **Headless scripts.** Without a terminal, `ask` denies any call that would prompt, and the agent's questions get an automatic reply that no answer is available. Configure explicit rules in `kinex.json` or pass `--auto` / `--yolo`.

## Sessions

A **session** is one conversation (`~/.local/share/kinex/agent/sessions/`), separate from the `.kinex/` **workspace** that holds your devices, programs, skills and recordings.

```sh
kinex --continue              # latest session in this folder (-c)
kinex --resume                # pick from a list (-r)
kinex --session 3f2a          # open by ID prefix
```

Inside Kinex, `/new` starts a fresh session, `/resume` switches to another, and `/tree` or `/fork` branches from an earlier message.

- **Same workspace.** Switching sessions (`/new`, `/resume`, `/fork`) keeps loaded devices connected, cancels in-flight calls, resets session grants and finalizes any active recording.
- **Quit or workspace change.** Stops the nodes Kinex started; external stacks such as a simulator or your robot's own ROS 2 drivers keep running.

## Context and export

Long sessions compact with `/compact [instructions]`. Kinex preserves device names, calibration state and unverified motion in the summary and restores its robotics context afterwards; the agent still reads fresh sensor data whenever current state matters.

Save a conversation with `/export [path]` or `kinex --export session.jsonl [out.html]`. To record sensor streams and commands rather than the chat, use [Record data](/docs/recording/).
