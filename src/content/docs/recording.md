---
title: Record robot data
description: Keep what the robot saw and did, with the conversation that drove it, to diagnose failures, replay runs and build training data.
group: Guides
order: 70
label: Record data
sources: ["docs/agent-integration.md", "docs/commands.md", "packages/core/src/commands.ts", "packages/core/src/record/spec.ts", "packages/core/src/tool/record.txt", "packages/core/src/record/layout.ts", "packages/core/src/record/schema.ts"]
---

A recording keeps a run on one timeline: what every device observed and was commanded to do, the world clock and frame tree, and the conversation that drove it. With it you can:

- **Diagnose a failure.** Point the agent at a recording to inspect trajectories, camera views and timing around a missed step.
- **Replay a run.** Every sample carries its world time, so camera views and joint states line up as they happened.
- **Build training data.** Synchronized camera views, joint states, commanded targets and outcome labels become episodes for training a [policy](/docs/models/#run-a-policy).

Recording only listens: it never commands a device or advances simulation time.

## How to record

### In a session

Devices must be loaded before they can be recorded, and in simulation the world clock too. Name each device with its max rate in Hz, or set rates and formats per operation:

```text
/record start arm=10 gripper=10 wrist_cam=5 pick up the red mug
/record start wrist_cam.image=10 wrist_cam.depth=2       # lower rate for heavy depth frames
/record start wrist_cam.image=10:bag                     # exact pixels instead of MP4, as calibration needs
```

While the agent works:

```text
/record snap wrist_cam grasp attempt     # read the camera once and mark the moment
/record status                           # counts, drops and errors so far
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
│   │   ├── frames/               # images from snapshots and device reads
│   │   └── events.jsonl          # one row per operation call on the device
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

`/record status` writes what has been captured so far to disk and reports each device's samples, the outputs skipped by rate filtering (`filtered`) and any queue losses (`transport_dropped`); `recording.json` keeps the same counts. A recording ends at `/record stop`, at `record.max_mb` in `.kinex/kinex.json` (`4096` MB by default), or when Kinex exits, and the manifest's `endedBy` says which. The outcome and summary given to `/record stop` are labels, not a check that the task succeeded.

To export only the chat transcript, use `/export` (see [Work with the agent](/docs/agent/)).

## Opening a recording

### Bags

Standard ROS 2 tools inspect any `bag/` folder directly:

```sh
ros2 bag info .kinex/recordings/rec_00mv475jct0000ur/devices/arm/stream/bag
```

With a ROS provider, Kinex Python includes `rosbag2_py`, so a program can read MCAP bags directly:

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

### Videos

A video holds a camera's frames in arrival order at a nominal frame rate, so read each frame's time from `samples.jsonl`, never from the video's own timeline. Each row of the index names the operation, the frame's `file` and position (`frame`), its world time (`world_ns`), the world's reset `epoch` and the camera's own stamp (`source_ns`):

```python
import json
import cv2
from kinex import args, finish

stream = args()["stream"]          # .kinex/recordings/<id>/devices/wrist_cam/stream
rows = [json.loads(line) for line in open(f"{stream}/samples.jsonl")]
frames = [row for row in rows if row["operation"] == "image"]
video = cv2.VideoCapture(f"{stream}/{frames[0]['file']}")
times = []
for row in frames:
    ok, image = video.read()               # the next frame, in arrival order
    times.append(row["world_ns"] / 1e9)    # its world time, from the index
finish({"frames": len(times), "seconds": times[-1] - times[0]})
```

A frame of another size or encoding starts the operation's next file, such as `image.1.mp4`, with `frame` counting from zero again.
