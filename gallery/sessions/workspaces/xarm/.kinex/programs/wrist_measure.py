"""Locate points the wrist camera sees, in xarm/base.

args: depth, a wrist depth image saved while the arm stands where it still is, and pixels,
a map of name to [u, v] in it, the object to grasp first. Writes every named point to
task-images/color-sort/wrist-points.json and returns {name: [x, y, z]} for the first;
raises when a pixel has no depth.

  exec .kinex/programs/wrist_measure.py depth="task-images/color-sort/007-wrist-depth.png" pixels={"corn": [350, 320], "table": [245, 255]}
"""
import asyncio
import json
from pathlib import Path

import numpy as np
from PIL import Image
from kinex import args, finish, lib


async def main():
    request = args()
    names = list(request["pixels"])
    pixels = np.array([request["pixels"][name] for name in names])
    depth_m = np.asarray(Image.open(request["depth"]), float)[pixels[:, 1], pixels[:, 0]] / 1000
    if not depth_m.all():
        raise ValueError(f"no depth at {[n for n, d in zip(names, depth_m) if not d]}")
    rays = await (await lib.images.camera_geometry("wrist_camera")).unproject(pixels)
    to_base = await lib.frames.lookup_transform("xarm:base", "wrist_camera:base")
    points = to_base.apply(rays * depth_m[:, None])
    Path("task-images/color-sort/wrist-points.json").write_text(
        json.dumps(dict(zip(names, points.tolist())), indent=2))
    finish({names[0]: points[0]})


asyncio.run(main())
