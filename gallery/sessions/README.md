# Gallery session panels

The five real-world gallery videos were recorded with an early Kinex whose tools (`servo`,
`device write`, `device ik`, `read`, a host `bash` and others) no longer exist. `build.py`
keeps the robot footage of each recorded master, with its timing, the title and the status
line, and sets them on one grid in a 1920×808 frame. The grid, the session cards and the device
map are the lab's `kinex-session-video` skill (`scripts/session_layout.py`), which also renders
new session videos; `build.py` imports them from the `--lab` checkout:
- header row: the title, subtitle and status line on the left, the device map on the right;
- body row: the footage and the session panel, with the same top and bottom.

A recording taller than 16:9 loses the excess equally at top and bottom: 5% each for the xArm
footage (16:10), 12.5% each for the cup footage (4:3). The master's "Kinex" heading, its session
prompt line and its rules are left out. The right-hand column is drawn again:
- a compact device map: the same devices, names and highlighting as the recorded one, with
  the drawing scaled to the header height and the names in rails at the panel's edges;
- a session panel whose cards use the Kinex 1.1.4 contract.

Each card in `<video>.yaml` re-expresses one or more consecutive recorded calls (`old`) as:
- an `exec` program,
- or the `device_stop`, `device`, `question` or `edit` call it already was.

The card appears when those calls ran and shows the camera image they returned. Programs are
complete asyncio scripts that use only devices (`topic`, `service`, `action`), `world` time and
the builtin `kinex.lib`. They are written to do what the recorded calls did. They are not the
recorded source.

## The old tools in the 1.1.4 contract

| Recorded call | Card |
| --- | --- |
| `servo` to joints | `device(arm).action("move")(joints=…)` where the arm serves a `move` action (YAM, D1); otherwise `lib.motion.trajectory` published on `joint_target` |
| `servo` to a pose | `move` with `pose=…` (YAM, xArm), or IK and `lib.motion.trajectory` on `joint_target` (D1) |
| `servo` along a straight tool path (slow moves near contact) | `lib.motion.cartesian` published on `joint_target`, then `joint_state` checked against the plan |
| several `servo` steps of one motion (a cube layer turn) | segments planned with `lib.motion.trajectory`, sent as one `joint_target` trajectory |
| `device ik` | `lib.kinematics.joint_model(arm).ik(pose, seed)`; an `IKError` names its reason |
| a raw `device write` of joint actions | one `joint_target` point timed by `time_from_start` |
| gripper `write` | `device(gripper).topic("target").publish({"data": …})`, then a world wait and `grasped` where the gripper reports it |
| base `write` with a velocity and a duration | `velocity` re-sent within the base's watchdog with `world.wait`, then `stop`; a mode change is `mode_target`, confirmed on `mode` |
| `read` of a camera image, or a status snapshot | `lib.images.camera_frame` (or `stereo_frame`), saved and attached with `finish(file=…)`; merged into the program of the move before it |
| host `bash` or a workspace script given arguments | a saved program run as `exec .kinex/programs/<name>.py` with `args` |
| `fk`, `triangulate`, `relative_pose` | `joint_model(arm).fk`, `camera_geometry(...).unproject` on both eyes, `lib.frames.lookup_transform` |
| a program's `try: … except: stop; raise` | gone: Kinex stops every device a failed program commanded |

A failed call fails on its card. Some failures come from the new library itself. For example,
`lib.motion.trajectory` raises `target outside joint limits recovery tolerance` from a start
beyond the joint limits, and an action goal aborts with its controller's reason. Others
come from the program's own check. In both cases the card shows the failure's last line.

## Workspaces

`workspaces/<robot>/devices.yaml` is how the session assumes each robot is registered: device
types from the builtin templates and the operations the programs use. The only additions are a
`move` action on the YAM, xArm and D1 arms, and the TeleAvatar's velocity-driven lift (`other`).
`workspaces/<robot>/.kinex/programs/` holds the saved programs that file cards run:

| Video | Workspace | Saved programs |
| --- | --- | --- |
| abc-yam-cube | yam | `solve_cube.py` (bidirectional search over U, R, F; replays recorded sequences) |
| real-hang-mug | yam | none |
| xarm-sort | xarm | `move_stage.py`, `measure_scene.py`, `wrist_measure.py` |
| teleavatar-tube-transfer | teleavatar | `tube_move.py` (straight fingertip moves; the recorded edit sets its 0.233 m tool offset) |
| go2-trash-clean | go2 | `trash_localize.py` |

## Regenerating

Inputs come from a checkout of stacx-lab.github.io with its Git LFS masters. Python 3.10+ with
Pillow, NumPy and PyYAML is required, plus ffmpeg with libx264 and libvpx-vp9.

```sh
python3 gallery/sessions/build.py --lab ../stacx-lab.github.io --check     # compile the specs
python3 gallery/sessions/build.py --lab ../stacx-lab.github.io --preview   # frames in .cache/<video>/preview
python3 gallery/sessions/build.py --lab ../stacx-lab.github.io             # render and publish
```

Add `--video <id>` to limit a run. A full render writes:
- the new master to `.cache/<video>/` (not committed);
- `public/media/gallery/<video>/<video>.{mp4,webm}` and their `manifest.json` entry;
- `provenance/<video>.json`: every card, its timing, the observation it shows, and the hashes
  of the recorded inputs and of this workspace.

The gallery player (`src/components/GalleryPlayer.astro`) is sized to the 1920×808 frame
(`W`, `H` in the skill's `session_layout.py`). If the frame size changes, change both.

`build.py` finds each camera observation in the master by redrawing the recorded panel with the
card code that drew the masters (`OriginalPanel`, kept here unchanged). It does not use the
skill's current cards for that.
