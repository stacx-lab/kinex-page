---
title: Integrate neural models as devices
description: Serve perception foundation models, VLA policies and world-action models as ROS 2 model devices and call them from programs.
group: Guides
order: 30
label: Integrate neural models
sources: ["docs/devices.md", "docs/communication.md", "packages/core/assets/builtin/device/templates/model/DEVICE.md", "packages/core/assets/builtin/device/sam3/DEVICE.md", "packages/core/assets/builtin/device/grounding-dino/DEVICE.md", "packages/core/assets/python/kinex/lib/images.py", "packages/core/assets/python/kinex/lib/frames.py"]
---

The agent reasons about the task; for specialist inference — perception foundation models, vision-language-action (VLA) policies, world-action models (WAMs) or whole-body controllers — Kinex serves neural models as first-class ROS 2 [model devices](/docs/architecture/#neural-models-and-ros-packages). A program calls them like any other device and decides how to act on their output. Some examples:

| Example | Kind | Operations |
| --- | --- | --- |
| [SAM3](https://huggingface.co/facebook/sam3) | Open-vocabulary segmentation | `detect` (text prompt), `segment_point` (pixel prompt) |
| [Grounding DINO](https://huggingface.co/IDEA-Research/grounding-dino-tiny) | Open-vocabulary detection | `detect` |
| [π0.5](https://github.com/Physical-Intelligence/openpi) | Vision-language-action policy | `infer` |

## Why models are devices

- **Heavy compute runs in its own process.** Inference can be expensive, so each model runs in a separate device process, with its own Python environment, on its own compute: `cpu`, a CUDA GPU, `mps` or a remote server.
- **Nothing else waits on it.** Because the model has its own runtime, a long forward pass never blocks Kinex, the agent or the other devices. A program that needs the answer simply awaits the call.
- **Load and unload set its lifecycle.** `/load sam3` starts the device process and puts the weights on the GPU; `/unload sam3` ends the process and frees the memory. A model holds GPU memory only while it is loaded.

## Add a model device

Tell `/register` which model and where to place it:

```text
/register sam3 on cuda:0
/register grounding-dino on cpu
/register model π0.5 from openpi on cuda:0
```

Registration prepares the model's own environment, downloads its weights, writes `profile.yaml` and leaves the device unloaded until a task needs it.

- **SAM3** weights are gated: request access at [facebook/sam3](https://huggingface.co/facebook/sam3) and export `HF_TOKEN` first.
- **π0.5** comes from [openpi](https://github.com/Physical-Intelligence/openpi) and needs an NVIDIA GPU. The agent wraps its inference as an `infer` operation through the generic `model` device type, the same way as in [Bring your own model](#bring-your-own-model).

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

Ask in plain words:

> Where is the red mug, in the arm's frame?

You don't write the program. The agent writes one like this, runs it with `exec` and reads the result. It calls SAM3 for the mug, takes the depth inside the mask and transforms the point into `arm:base`:

```python
# written by the agent, run with exec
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

- **Stamped transform.** The agent passes `image` to the lookup, so the point uses where the camera sat when the frame was captured, even on a moving wrist.
- **Visual check.** The program returns the frame with `file=[image]`, so the agent sees the match itself before it moves anything.
- **Box-only detectors.** With Grounding DINO, the agent prompts with lowercase `.`-separated phrases (such as `red mug . bowl`) and gets boxes without masks.

## Run a policy

Or hand the task to a policy:

> Use π0.5 to put the bowl on the plate.

A VLA such as π0.5 predicts short action chunks from camera views, robot state and a task instruction. It only predicts: the agent writes the control loop around it, after reading the `infer` description to learn what the checkpoint expects and returns. Here the checkpoint outputs joint positions and a grip value, and the agent runs this program with `exec`:

```python
# written by the agent, run with exec
import asyncio
from kinex import device, finish, lib, world

CAMERAS = ("camera_scene", "camera_wrist")
HZ = 10        # control rate the policy was trained at
STEPS = 8      # actions executed per predicted chunk

async def views():
    return [(await lib.images.camera_frame(cam))[0] for cam in CAMERAS]

async def main():
    arm, gripper, policy = device("arm"), device("gripper"), device("pi05")
    model = lib.kinematics.joint_model("arm")
    for chunk in range(5):
        state = await arm.topic("joint_state").next()
        reply = await policy.service("infer")(task="put the bowl on the plate", obs={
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

- **Receding horizon.** The agent executes only the first `STEPS` actions of each chunk, so motion stays anchored to fresh observations. In stepped simulation the world pauses while `infer` runs.
- **The agent fits the loop to the policy.** Checkpoints differ in what they output. π0.5's LIBERO checkpoint, for example, outputs end-effector deltas, so the agent maps them onto `pose_target` or `lib.kinematics` IK instead.
- **The agent checks the outcome.** The program ends with fresh camera views, so the agent sees whether the bowl is on the plate. If not, it can run the policy again or finish the task with a program of its own.

## Bring your own model

Wrap any local or remote inference server the same way:

```text
/register model my-detector served at http://gpu-box:8000, API key in DET_API_KEY
```

Keep API keys in environment variables, never in profiles. If your detector matches SAM3's `detect` fields, programs written for SAM3 work with it as is.
