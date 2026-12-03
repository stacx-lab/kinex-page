"""Locate a piece of trash, or the bin, in a camera's view, in arm/base.

args: camera, d435 (head) or d405 (wrist), and box, [u0, u1, v0, v1], a pixel window
around the object in the camera's colour image. Takes a fresh frame and the depth inside
the window, and returns the object's centre and extent in arm/base, metres:
{"center": [x, y, z], "size": [dx, dy, dz]}. Raises when less than a quarter of the
window has valid depth.

  exec .kinex/programs/trash_localize.py camera="d405" box=[205, 305, 140, 340]
"""
import asyncio

import numpy as np
from kinex import args, finish, lib


async def main():
    request = args()
    camera = request["camera"]
    u0, u1, v0, v1 = request["box"]
    _, depth = await lib.images.camera_frame(camera)
    window = lib.images.image_array(depth)[v0:v1 + 1, u0:u1 + 1] / 1000
    v, u = np.nonzero(window)
    if len(u) < window.size / 4:
        raise ValueError("too little valid depth in the box")
    rays = await (await lib.images.camera_geometry(camera)).unproject(np.column_stack([u + u0, v + v0]))
    to_arm = await lib.frames.lookup_transform("arm:base", f"{camera}:base")
    points = to_arm.apply(rays * window[v, u][:, None])
    low, high = np.percentile(points, [5, 95], axis=0)
    finish({"center": np.median(points, axis=0), "size": high - low})


asyncio.run(main())
