"""Run one stage of a pick-and-place on the xArm, saving a third-person view after each step.

args: steps, a list of
  {"tcp": [x, y, z], "q": [qx, qy, qz, qw], "speed": s, "label": name}
      move the tool centre point to tcp in xarm/base, pointing down unless q is given,
      at speed s (default 0.2), with the arm's `move` action;
  {"grip": opening, "label": name}
      set the soft-tip gripper's opening, 0 closed to 1 open.
After each step the third-person colour and depth images are saved as
task-images/color-sort/<label>-color.png and -depth.png; the colour images are returned.
A move the controller aborts raises its reason and ends the stage there.

  exec .kinex/programs/move_stage.py steps=[{"tcp": [0.44, 0.174, 0.25], "label": "002-overhead"}]
"""
import asyncio
import shutil
from pathlib import Path

from kinex import args, device, finish, lib, world

OUT = Path("task-images/color-sort")
DOWN = [1, 0, 0, 0]


async def step(spec):
    if "grip" in spec:
        await device("gripper").topic("target").publish({"data": float(spec["grip"])})
        await world.wait(1.0)
    else:
        pose = [*spec["tcp"], *spec.get("q", DOWN)]
        await device("xarm").action("move")(pose=pose, speed=spec.get("speed", 0.2))
    image, depth = await lib.images.camera_frame("third_person_camera")
    color = OUT / f"{spec['label']}-color.png"
    shutil.copy(lib.images.save_image(image), color)
    shutil.copy(lib.images.save_image(depth), OUT / f"{spec['label']}-depth.png")
    return str(color)


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    finish(file=[await step(spec) for spec in args()["steps"]])


asyncio.run(main())
