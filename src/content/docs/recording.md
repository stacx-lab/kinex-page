---
title: Record runs and sensor data
description: Capture camera video, compressed MCAP bags and session traces, inspect what was recorded and read recordings in Python.
group: Guides
order: 70
label: Record runs & data
sources: ["docs/agent-integration.md", "docs/commands.md", "packages/core/src/commands.ts", "packages/core/src/record/spec.ts", "packages/core/src/tool/record.txt", "packages/core/src/record/layout.ts", "packages/core/src/record/schema.ts"]
---

A recording captures what your devices observed and what they were commanded to do across turns, alongside the conversation that drove the run. Recording is passive: it never advances simulation time.

## How to record

### In a session

Only loaded devices can be recorded. Name each device with its max rate in Hz, or set rates and formats per operation:

```text
/record start arm=10 gripper=10 wrist_cam=5 pick up the red mug
/record start wrist_cam.image=10 wrist_cam.depth=2       # lower rate for heavy depth frames
/record start wrist_cam.image=10:bag                     # lossless raw pixels instead of MP4
```

While the agent works:

```text
/record snap wrist_cam grasp attempt     # save a snapshot and mark the timeline
/record status                           # inspect message counts and drops
/record stop success Mug placed cleanly  # finalize with success, failure or partial
```

`/record snap` without an active recording saves a standalone snapshot.

### In scripted and agent-driven runs

```sh
kinex -p --record "arm=10 wrist_cam.image=10 wrist_cam.depth=2" "Pick up the red mug"
kinex --enable-recording                 # expose the record tool so the agent can record trials
```

## What you get

Each recording writes a folder under `.kinex/recordings/`:

```text
.kinex/recordings/rec_00mv475jct0000ur/
├── recording.json          # manifest: task, rates, formats, counts, outcome
├── timeline.jsonl          # start, tool calls, snaps and stop
├── trace.json              # conversation messages and tool calls
├── profile/                # snapshot of workspace.yaml and device profiles
├── tf/bag/                 # workspace /clock and /tf, recorded once for the domain
├── devices/
│   ├── wrist_cam/
│   │   ├── stream/
│   │   │   ├── image.mp4         # fragmented H.264 video for 8-bit color
│   │   │   ├── bag/              # Zstd-compressed MCAP bag for depth and typed topics
│   │   │   ├── operations.json   # recorded operations and ROS topic names
│   │   │   └── samples.jsonl     # per-sample world time, epoch and video frame index
│   │   ├── frames/               # images from /record snap
│   │   └── events.jsonl          # direct device-tool calls
│   └── arm/
│       └── ...
└── passive/                # other devices the agent touched outside your spec
```

Kinex stores each kind of data in the form that suits it:

| Data | Stored as | Details |
| --- | --- | --- |
| 8-bit color images | `stream/<operation>.mp4` | Fragmented H.264 (2–3 orders smaller, readable even if interrupted); use `:bag` for lossless pixels |
| Depth, states and commands | `stream/bag/` | Zstd-compressed [rosbag2](https://github.com/ros2/rosbag2) MCAP bag (SQLite fallback if MCAP is absent) |
| Clock and transforms | `tf/bag/` | Recorded once for all devices, without rate filtering |
| Frame timing | `samples.jsonl` | Authoritative world-time stamp and frame index (never rely on nominal MP4 FPS) |

### Checking a recording

`/record status` and `recording.json` report sample counts, rate-filtered outputs and any queue drops per device. Recordings stop when you run `/record stop`, when `record.max_mb` in `.kinex/kinex.json` is reached (`4096` MB default), or when Kinex exits.

## Opening a recording

Standard ROS 2 tools inspect any `bag/` folder directly:

```sh
ros2 bag info .kinex/recordings/rec_00mv475jct0000ur/devices/arm/stream/bag
```

Kinex Python includes `rosbag2_py`, so a program can read MCAP bags directly:

```python
import rosbag2_py
from rclpy.serialization import deserialize_message
from rosidl_runtime_py.utilities import get_message
from kinex import args, finish

reader = rosbag2_py.SequentialReader()
reader.open(rosbag2_py.StorageOptions(uri=args()["bag"], storage_id="mcap"),
            rosbag2_py.ConverterOptions("cdr", "cdr"))
types = {t.name: get_message(t.type) for t in reader.get_all_topics_and_types()}
positions = []
while reader.has_next():
    topic, data, _ = reader.read_next()
    if topic == "/kinex/arm/joint_state":
        positions.append(list(deserialize_message(data, types[topic]).position))
finish({"topics": sorted(types), "joint_states": len(positions), "last": positions[-1:]})
```

## Using recordings

- **Diagnosing failures.** Point the agent at past recordings to inspect trajectories, camera views and timing around a missed step.
- **Training policies.** Synchronized MP4 views, proprioception, commanded targets and outcome labels convert cleanly into episodes for [model devices](/docs/models/#run-a-policy).

To export only the chat transcript, use `/export` (see [Working with the agent](/docs/agent/)).
