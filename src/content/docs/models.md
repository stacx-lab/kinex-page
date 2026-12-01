---
title: Integrate neural models as devices
description: Serve perception foundation models, VLA policies and world-action models as ROS 2 model devices and call them from programs.
group: Guides
order: 30
label: Integrate neural models
sources: ["docs/devices.md", "docs/communication.md", "packages/core/assets/builtin/device/templates/model/DEVICE.md", "packages/core/assets/builtin/device/sam3/DEVICE.md", "packages/core/assets/builtin/device/grounding-dino/DEVICE.md", "packages/core/assets/builtin/device/fastwam/DEVICE.md", "packages/core/assets/python/kinex/lib/images.py", "packages/core/assets/python/kinex/lib/frames.py"]
---

The agent reasons about the task; for specialist inference — perception foundation models, vision-language-action (VLA) policies, world-action models (WAMs) or whole-body controllers — Kinex serves neural models as first-class ROS 2 [model devices](/docs/devices/#model-devices). A program calls them like any other device and decides how to act on their output.

| Bundled model | Kind | Operations |
| --- | --- | --- |
| [SAM3](https://huggingface.co/facebook/sam3) | Open-vocabulary segmentation | `detect` (text prompt), `segment_point` (pixel prompt) |
| [Grounding DINO](https://huggingface.co/IDEA-Research/grounding-dino-tiny) | Open-vocabulary detection | `detect` |
| [FastWAM](https://github.com/yuantianyuan01/FastWAM) | World-action policy for LIBERO and RoboTwin | `infer` |

## Add a model device

Tell `/register` which model and where to place it:

```text
/register sam3 on cuda:0
/register grounding-dino on cpu
/register fastwam libero_uncond_2cam224 on cuda:0
```

Registration prepares the device's isolated environment, downloads weights, writes `profile.yaml` and leaves the device unloaded. Load it when needed, and unload it to free GPU or CPU memory:

```text
/load sam3
```

- **SAM3** weights are gated: request access at [facebook/sam3](https://huggingface.co/facebook/sam3) and export `HF_TOKEN` first.
- **FastWAM** requires CUDA (~26 GB download); variants are `libero_uncond_2cam224`, `libero_optional_idm_2cam224` and `robotwin_uncond_3cam_384`.

Model operations use `custom_interfaces/srv/Json`, exchanging keyword fields and dicts with images passed as file paths:

```yaml
operations:
  detect:
    description: "Segment a noun phrase. Input {image: image file path, prompt, min_score: default 0.25, max_results: default 10}. Output {results: [{box: [x1, y1, x2, y2] in input pixels, score, label: the prompt, mask: binary PNG path at input size}]} sorted by score."
    transport: service
    direction: input
    endpoint: /kinex/sam3/detect
    type: custom_interfaces/srv/Json
```

## Find an object in 3D

This program calls SAM3 for the mug, samples registered depth inside the mask and transforms the point into `arm:base`:

```python
import asyncio
import numpy as np
from PIL import Image
from kinex import device, finish, lib

CAMERA = "camera_wrist"

async def main():
    image, depth = await lib.images.camera_frame(CAMERA)
    found = await device("sam3").service("detect")(
        prompt="red mug", image=lib.images.save_image(image))
    if not found["results"]:
        finish({"found": False}, file=[image])
    best = found["results"][0]

    mask = np.asarray(Image.open(best["mask"])) > 0
    scale = device(CAMERA).profile["depth"]["scale_m_per_unit"]
    metres = lib.images.image_array(depth) * scale
    z = float(np.median(metres[mask & (metres > 0)]))     # depth of the mug
    v, u = np.argwhere(mask).mean(axis=0)                 # centre pixel

    geometry = await lib.images.camera_geometry(CAMERA)
    ray = (await geometry.unproject([[u, v]]))[0]         # optical ray with Z = 1
    to_arm = await lib.frames.lookup_transform("arm:base", image.header.frame_id, image)
    finish({"found": True, "score": best["score"],
            "mug_in_arm_base": to_arm.apply(ray * z)}, file=[image])

asyncio.run(main())
```

- **Stamped transform.** Passing `image` resolves where the camera sat when the frame was captured, even on a moving wrist.
- **Visual check.** Returning `file=[image]` lets the agent verify the match before moving anything.
- **Box-only detectors.** Grounding DINO's `detect` takes lowercase `.`-separated prompts (such as `red mug . bowl`) and returns bounding boxes without masks.

## Run a policy

A VLA predicts short action chunks from camera views, robot state and a task instruction. The model only predicts; the program controls receding-horizon execution:

```python
import asyncio
from kinex import args, device, finish, lib, world

CAMERAS = ("camera_scene", "camera_wrist")
HZ = 10        # control rate the policy was trained at
STEPS = 8      # actions executed per predicted chunk

async def views():
    return [(await lib.images.camera_frame(cam))[0] for cam in CAMERAS]

async def main():
    arm, gripper, policy = device("arm"), device("gripper"), device("policy")
    model = lib.kinematics.joint_model("arm")
    for chunk in range(5):
        state = await arm.topic("joint_state").next()
        reply = await policy.service("infer")(task=args()["task"], obs={
            "images": [lib.images.save_image(img) for img in await views()],
            "state": list(state.position)})
        for *joints, grip in reply["actions"][:STEPS]:
            await arm.topic("joint_target").publish({"joint_names": model.names, "points": [
                {"positions": joints, "time_from_start": 1 / HZ}]})
            await gripper.topic("target").publish({"data": grip})
            await world.wait(1 / HZ)
    await world.wait(0.5)                                 # let the last step settle
    finish({"chunks": chunk + 1}, file=await views())

asyncio.run(main())
```

- **Receding horizon.** Executing only the first `STEPS` actions keeps motion anchored to fresh observations, and in stepped simulation the world pauses while `infer` runs.
- **Policy-specific outputs.** Read each model's `infer` description: policies that output end-effector pose deltas (such as FastWAM on LIBERO) map onto `pose_target` or `lib.kinematics` IK.

## Bring your own model

Wrap any local or remote inference server the same way:

```text
/register model my-detector served at http://gpu-box:8000, API key in DET_API_KEY
```

Keep API keys in environment variables, never in profiles. If your detector matches SAM3's `detect` fields, existing programs work with it unchanged.
