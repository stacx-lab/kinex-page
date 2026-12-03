"""Measure where objects stand on the table from the third-person camera, in xarm/base.

args (optional): depth, a third-person depth image saved by move_stage.py, and pixels, a
map of name to [u, v] in it. Without them it takes a fresh frame and measures only the
table. Writes task-images/color-sort/scene.json: the table height and, for each name, its
point and its height above the table.
"""
import asyncio
import json
from pathlib import Path

import numpy as np
from PIL import Image
from kinex import args, lib

OUT = Path("task-images/color-sort")


async def main():
    request = args()
    if "depth" in request:
        depth = np.asarray(Image.open(request["depth"]), float) / 1000
    else:
        _, frame = await lib.images.camera_frame("third_person_camera")
        depth = lib.images.image_array(frame).astype(float) / 1000
    pixels = {"table": [depth.shape[1] // 2, depth.shape[0] - 40], **request.get("pixels", {})}
    names = list(pixels)
    uv = np.array([pixels[name] for name in names])
    rays = await (await lib.images.camera_geometry("third_person_camera")).unproject(uv)
    to_base = await lib.frames.lookup_transform("xarm:base", "third_person_camera:base")
    points = to_base.apply(rays * depth[uv[:, 1], uv[:, 0]][:, None])
    table = float(points[0][2])
    scene = {"table_z": table, **{name: {"point": point.tolist(), "height": float(point[2] - table)}
                                  for name, point in zip(names[1:], points[1:])}}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "scene.json").write_text(json.dumps(scene, indent=2))


asyncio.run(main())
