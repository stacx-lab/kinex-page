"""Move a TeleAvatar arm's fingertips along straight lines, then look through the cameras.

args:
  arm           right_arm or left_arm
  xyz           the fingertip goal in <arm>/base, metres; or
  delta         its offset from where the fingertips are, or a list of offsets taken in turn
  quat          the fingertip orientation in <arm>/base, [qx, qy, qz, qw]; kept when omitted
  speed         a fraction of the joint limits (default 0.1)
  linear_speed  the fingertips' peak speed in m/s (default 0.02)
  cameras       stereo cameras to look through afterwards, by default head_stereo and the
                arm's wrist pair; each left image is saved as task-images/tube/<camera>.png
                and attached
The arm must be at rest. The whole path is planned before anything is sent: when IK cannot
follow it the program raises "no motion submitted" and the arm stays where it is. A move
that ends away from its plan raises.

  exec .kinex/programs/tube_move.py arm="right_arm" delta=[0,0,-0.004] speed=0.05 linear_speed=0.002
"""
import asyncio
import shutil
from pathlib import Path

import numpy as np
from kinex import args, device, finish, lib, pose, world

PERIOD = 0.01
OUT = Path("task-images/tube")
# The fingertip centre in the frame of the arm's URDF tip.
TOOL = pose([0.233, 0, 0, 0, 0, 0, 1])


def goals(request, tip):
    """The fingertip poses to pass through, in <arm>/base."""
    quat = request.get("quat") or tip.rotation.as_quat().tolist()
    if "xyz" in request:
        return [pose([*request["xyz"], *quat])]
    offsets = np.atleast_2d(np.asarray(request["delta"], float))
    return [pose([*point, *quat]) for point in tip.translation + np.cumsum(offsets, axis=0)]


async def joints(arm, model):
    """Measured positions in the model's order, and the fastest joint's speed."""
    state = await arm.topic("joint_state").next()
    measured = dict(zip(state.name, state.position))
    return [measured[name] for name in model.names], max(map(abs, state.velocity), default=0.0)


async def main():
    request = args()
    name = request["arm"]
    arm, model = device(name), lib.kinematics.joint_model(name)
    start, moving = await joints(arm, model)
    if moving > 0.01:
        raise RuntimeError(f"{name} is still moving")
    tip = model.fk(start) * TOOL
    path = goals(request, tip)
    try:
        plan = lib.motion.cartesian(model, start, [goal * TOOL.inv() for goal in path], PERIOD,
                                    fraction=request.get("speed", 0.1))
    except lib.kinematics.IKError as error:
        raise RuntimeError("no motion submitted") from error
    # The planned profile peaks at 1.875 times its mean speed.
    length = sum(np.linalg.norm(b.translation - a.translation) for a, b in zip([tip, *path], path))
    duration = max(plan.duration_s, 1.875 * length / request.get("linear_speed", 0.02))
    step = duration / len(plan.actions)
    points = [{"positions": list(q), "time_from_start": (i + 1) * step} for i, q in enumerate(plan.actions)]
    await arm.topic("joint_target").publish({"joint_names": model.names, "points": points})
    await world.wait(duration + 0.3)
    end, _ = await joints(arm, model)
    if max(abs(a - b) for a, b in zip(end, plan.actions[-1])) > 0.01:
        raise RuntimeError(f"{name} stopped short of its goal")
    OUT.mkdir(parents=True, exist_ok=True)
    files = []
    for camera in request.get("cameras", ["head_stereo", f"{name.split('_')[0]}_wrist_stereo"]):
        left, _ = await lib.images.stereo_frame(camera)
        files.append(str(shutil.copy(lib.images.save_image(left), OUT / f"{camera}.png")))
    finish(file=files)


asyncio.run(main())
