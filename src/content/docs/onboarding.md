---
title: Onboard and calibrate hardware
description: How Kinex brings up new hardware and measures the physical facts a task depends on.
group: Guides
order: 20
label: Onboard & calibrate
sources: ["docs/setup.md", "packages/setup/README.md", "packages/setup/src/workflows/onboarding.txt", "packages/setup/src/workflows/calibrate.txt", "packages/core/assets/builtin/skill/setup-device/SKILL.md", "packages/setup/assets/lib/calibration/__init__.py"]
---

Getting a physical robot ready has two parts: describing the hardware so Kinex can talk to it (**onboarding**), and measuring the spatial or sensor facts a task depends on (**calibration**). Both are scoped to your task — Kinex prepares what the task needs now and leaves the rest marked `???` for later.

<div class="caveat">
<p class="caveat-title">Supervise every motion</p>
<p>Share vendor SDKs, ROS drivers, manuals and URDFs up front, place calibration targets when asked, and keep a physical emergency stop within reach whenever the robot moves.</p>
</div>

## Onboarding

Open Kinex in your [robot workspace](/docs/real-robots/#1-open-a-workspace) and describe your cell and goal, with or without `/onboarding`:

> I have a robot arm, a gripper and an overhead camera. Help me set them up to pick objects from the table.

The agent reuses whatever the workspace already holds, asks for missing facts in small batches (always offering "unknown"), and works device by device:

1. **Settles the ROS 2 distribution** (`ros-jazzy` or `ros-humble`) and sets up the `world` clock device.
2. **Prepares each device** with `setup-device`: writes its profile, sets up or connects its node, loads it and verifies that it reads, rejects bad inputs and stops.
3. **Plans task calibration**, deferring anything the task doesn't depend on.

It never invents unknown geometry or silent speed caps: limits come from your hardware or URDF unless you ask for a tighter cap. To add or remove hardware later, simply tell the agent what changed (or use `/register` and `/unregister`).

## Calibration

Say what you want the robot to do, or what moved:

> Help the arm pick objects using the overhead camera. Check what needs calibrating first.

> I moved the wrist camera. Update its calibration before we continue.

Sampling and numerical solving run directly inside `exec` programs through `kinex.lib.calibration`:

1. **Prepare.** Reuse trusted manufacturer or URDF facts and list only what must be measured.
2. **Sample at rest.** Move the robot or place a target, wait until measured velocities settle, and archive raw images and readings.
3. **Solve and verify.** Estimate the parameters and check residuals (such as reprojection RMSE or pivot radius).
4. **Apply.** Update the device profile only when the checks pass; a failed check stays flagged rather than overwriting good values.

### What can be calibrated

| Calibration | Determines | Skills |
| --- | --- | --- |
| Camera intrinsics | Pinhole or fisheye projection and distortion | `calibrate-camera-intrinsics` |
| Camera extrinsics | Eye-in-hand, eye-to-hand and multi-camera mounts | `calibrate-camera-extrinsics` |
| Tool-center point (TCP) | The tool's working tip in its own base frame, from multi-orientation pivots | `calibrate-tcp-offset` |
| Arm mount & dual-arm | Where an arm sits on a table, base or torso, and how two arms align | `calibrate-fixed-arm-mount`, `calibrate-dual-arm` |
| Joint range & gripper grip | Joint limits, plus a gripper's actuated joint and open/closed positions | `calibrate-joint-range`, `calibrate-gripper-grip` |
| Sensor bias & base checks | Static IMU or force/torque zero bias, and mobile-base motion and stop response | `calibrate-sensor-bias`, `verify-base-interface`, `verify-base-motion`, `verify-base-posture` |
| World geometry | Workspace bounds and support surfaces | `calibrate-world-geometry` |

For a custom procedure of your own, see [Write custom skills](/docs/writing-skills/).

### Calibration in practice

These recordings show Kinex calibrating a simulated YAM dual-arm cell, played at 5× speed.

<figure>
  <video src="/video/calib-wrist-cameras.mp4" poster="/video/calib-wrist-cameras.jpg" controls muted playsinline preload="none"></video>
  <figcaption><b>Wrist cameras.</b> Each arm moves its wrist camera around a fixed calibration board to solve the camera-to-flange mount.</figcaption>
</figure>

<figure>
  <video src="/video/calib-overhead-camera.mp4" poster="/video/calib-overhead-camera.jpg" controls muted playsinline preload="none"></video>
  <figcaption><b>Overhead camera.</b> The left arm presents a calibration board to the fixed overhead camera across several poses.</figcaption>
</figure>

<figure>
  <video src="/video/calib-dual-arm.mp4" poster="/video/calib-dual-arm.jpg" controls muted playsinline preload="none"></video>
  <figcaption><b>Dual arm.</b> Both arms touch shared reference points on the table to align the right arm's base to the left.</figcaption>
</figure>
