---
title: Write custom skills
description: Provide human procedural guidance for your lab — what goes in SKILL.md, where it lives and how to refine it.
group: Guides
order: 50
label: Write custom skills
sources: ["docs/architecture.md", "docs/overview.md", "packages/core/src/skill/index.ts", "packages/core/src/tool/skill.txt"]
---

The agent writes its own control code; a **skill** tells it how *your lab* approaches a task. Write one when you keep giving the same operational guidance, when safety requires a specific sequence or when a failure taught a lesson worth keeping.

## Create a skill

A skill is a folder under `.kinex/skills/` with a `SKILL.md` and optional reference notes beside it:

```text
.kinex/skills/
└── pick-and-place/
    ├── SKILL.md
    └── bin-layout.md          # optional notes referenced by the skill
```

`SKILL.md` starts with single-line YAML frontmatter, followed by Markdown:

```markdown
---
name: pick-and-place
description: Pick an object from the table and drop it in one of the bins, using the wrist camera to find both.
---

# Pick and place

1. Find the object with the wrist camera. Check the image before moving.
2. Look up the target bin in `bin-layout.md`.
3. Approach from 10 cm above, descend, grasp and lift. Confirm that the
   gripper reports `grasped`; if it doesn't, open, back off and look again.
4. Release 5 cm above the bin.
5. Confirm from the overhead camera that the object is in the bin.
```

| Field | Meaning |
| --- | --- |
| `name` | Skill identifier (defaults to the folder name) |
| `description` | One-line trigger shown in the agent's context so it knows when to load the skill |

## What to write

Write for a capable colleague who knows robotics and Python but has never seen your cell:

- **State when it applies** in `description`, using the words a task prompt would use.
- **Order the stages**, naming the specific devices, frames and clearances that matter.
- **Require concrete checks**: *"confirm from the overhead camera"* beats *"make sure it worked"*.
- **Cover recovery**: what to do on a missed grasp, a stall or an occluded view.
- **Skip boilerplate.** The agent already reads device profiles and `kinex.lib` signatures; move reusable code into [`.kinex/lib/` or `.kinex/programs/`](/docs/programs/) and reference it by name.

## Try it and improve it

Edited skills take effect from your next prompt with no restart. Give a matching task (or name the skill explicitly) and check for the `skill` tool call.

- **Draft from a good run.** After a task succeeds interactively, ask: *"write a skill for what we just did"*.
- **Refine from recordings.** [Record](/docs/recording/) attempts and have the agent diagnose what failed.
- **Distill automatically.** In simulation, a [`kinex code-as-skill`](/docs/run-self-improvement/) campaign practises a suite of tasks and evolves skills and `.kinex/lib/` code together.

Skills resolve nearest first — `.kinex/skills/`, ancestor `.kinex/skills/`, `~/.config/kinex/skills/`, then [bundled skills](/docs/architecture/#skill-layer) — so a project skill with the same name cleanly overrides a built-in one.
