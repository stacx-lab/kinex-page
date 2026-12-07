---
title: Profiles and ROS interfaces
description: Field schemas for workspace.yaml and devices/<name>/profile.yaml across all 11 device types, plus Kinex's custom ROS 2 interfaces.
group: Reference
order: 50
label: Profiles & ROS interfaces
sources: ["packages/core/src/device/profile/schema.ts", "packages/core/src/device/profile/common.ts", "packages/core/src/device/profile/operations.ts", "packages/core/src/device/profile/*.ts", "packages/core/assets/ros/custom_interfaces"]
---

Every robot and device in a workspace is described on disk by schema-validated YAML and connected on the wire through typed ROS 2 interfaces. For conceptual design, see [Architecture](/docs/architecture/#device-layer); for directory layout, `kinex.json` and permissions, see [Workspace & settings](/docs/workspace/).

## Workspace manifest

`.kinex/workspace.yaml` stores whole-robot identity and workspace-wide safety bounds, read in Python with `robot()`. Individual devices are discovered from `.kinex/devices/*/profile.yaml`, not listed here.

```yaml
identity:
  id: tabletop-franka
  name: Franka Tabletop Cell
  kind: arm                   # arm | mobile | quadruped | humanoid | other
  model: Franka Research 3
  source: user
safety:
  source: calibration
  keep_out_zones:
    - min: [-0.8, -0.8, -0.05]
      max: [0.8, 0.8, 0.0]    # axis-aligned box in metres
meta:
  created_at: "2026-11-20T14:02:11.000Z"
  updated_at: "2026-11-24T09:30:45.000Z"
```

- **`identity`.** Declares `id`, `name`, `kind` (`arm`, `mobile`, `quadruped`, `humanoid` or `other`) and `model` (`"???"` until known).
- **`safety.keep_out_zones`.** Axis-aligned `{ min: [x, y, z], max: [x, y, z] }` boxes in metres. They are workspace data that programs read with `robot()`; Kinex itself doesn't enforce them.
- **`source`.** Provenance tag (`user`, `calibration`, `introspected`, `default` or `unknown`) tracked per section.
- **`meta`.** Creation and update timestamps, required in every manifest and profile. Kinex sets them whenever it writes the file; a hand-written file without them fails validation, and `robot()` then reports that no robot is onboarded.

## Device profiles

Each `.kinex/devices/<name>/profile.yaml` validates against a strict schema discriminated by `type`.

### Types

| Type | For | Typical operations |
| --- | --- | --- |
| `joint` | Arms, lifts, torsos and dexterous hands described by a URDF | `joint_state`, `joint_target` or `pose_target`, an optional action such as `FollowJointTrajectory`, `stop` |
| `gripper` | Grippers with an actuated grip joint | `joint_state`, `target`, `grasped`, `stop` |
| `suction` | Suction cups and vacuum tools | `target`, `grasped`, `stop` |
| `locomotion` | Wheeled bases, quadrupeds and humanoid walking controllers | `velocity`, `odometry`, `mode` and `mode_target`, `posture`, `stop` |
| `rgb` | Mono and stereo color cameras | `image` (or `left_image`, `right_image`) |
| `rgbd` | Registered color and depth cameras | `image`, `depth` |
| `imu` | Inertial sensors | `imu` |
| `force_torque` | Wrist and joint force/torque sensors | `wrench`, `zero` |
| `model` | Detectors, segmenters, policies and other inference services | Named for what they compute, such as `detect` or `infer` |
| `world` | The world clock, at most one per ROS domain. Without one, `world.now()` fails. | `now`, `wait`, `stop` |
| `other` | Anything else | Whatever its profile declares |

Operation names are mostly recommendations: a device's own profile decides what it offers, and the agent reads the profile instead of assuming from the type. A few names carry meaning:

- `stop` must be a `std_srvs/srv/Trigger` service, and a commanded actuator or world device with a runtime must have one.
- `load`, `unload` and `status` are reserved for Kinex.
- A joint device's URDF links join the frame tree only when it has `joint_state`.
- Camera helpers read `image`, `depth` and, on stereo cameras, `left_image` and `right_image`.

### Example

Each device lives in its own folder, with its node and, for joint and gripper devices, its URDF:

```text
.kinex/devices/arm/
├── profile.yaml
├── node.py
└── arm.urdf
```

A shortened arm profile:

```yaml
name: arm
type: joint
description: 6-DoF arm on the table, driven by its ros2_control trajectory controller.
loaded: false                  # new devices start unloaded; /load sets this
runtime:
  nodes: [{entry: node.py, factory: create}]
operations:
  joint_state:
    description: Measured joint positions and velocities in URDF units.
    transport: topic
    direction: output
    endpoint: /kinex/arm/joint_state
    type: sensor_msgs/msg/JointState
  joint_target:
    description: Joint trajectory over the commanded joints. A new trajectory replaces the active one.
    transport: topic
    direction: input
    endpoint: /kinex/arm/joint_target
    type: trajectory_msgs/msg/JointTrajectory
  stop:
    description: Stop motion and hold the measured posture.
    transport: service
    direction: input
    endpoint: /kinex/arm/stop
    type: std_srvs/srv/Trigger
model: {format: urdf, path: arm.urdf, base_link: base_link, tip_links: [flange]}
frames:
  base: {parent: world:base, translation_m: [0.4, 0, 0], rotation_xyzw: [0, 0, 0, 1]}
meta: {created_at: "2026-11-20T14:05:37.000Z", updated_at: "2026-11-24T09:31:02.000Z"}
```

### Common fields

| Field | Holds |
| --- | --- |
| `name`, `type`, `description` | Device identifier, schema discriminator and capability summary |
| `loaded` | Whether the device connects when a session starts. Devices Kinex writes start unloaded; `/load` and `/unload`, or the agent's `device` tool, set it, and profile edits can't. |
| `source`, `method`, `calibrated_at` | Provenance: where a value came from (`user`, `calibration`, `introspected`, `default` or `unknown`), how it was measured (`unknown` by default, `factory`, `introspection`, `manual`, `survey`, `joint_range`, `tcp_pivot`, `bias`, `checkerboard`, `charuco`, `hand_eye`, `stereo` or `plane_fit`) and an ISO timestamp |
| `runtime` | Optional ROS 2 runtime: `nodes: [{ entry, factory }]` (`factory` defaults to `create`; use `nodes: []` for external stacks), `domain_id` (0–232, default 0), `namespace`, `interpreter`, `overlays`, `observation` for the operation a snapshot reads, and `ready_timeout_s` (default 30). Without a runtime, a device has no callable operations. |
| `operations` | Named `topic`, `service` and `action` endpoints, each with a `description`, `transport`, `direction` (`input` or `output`; services and actions are inputs), `endpoint` and ROS `type`, plus optional `qos` (`depth` 1–1024, `reliability`, `durability`) and `timeout_s` (default 10) |
| `frames` | Local `tf2` frames, each with a `parent` (`device:frame`, or `null` for a root), `translation_m` and unit quaternion `rotation_xyzw`. Every type except `model` and `other` needs a `base` frame; `model` has none. |
| `meta` | `created_at` and `updated_at` timestamps, written by Kinex |

Any unmeasured physical parameter or transform component is written explicitly as `"???"`; a field left out also counts as `"???"`. `null` means absent or not applicable, never unknown. Kinex leaves an edge out of `/tf_static` while any part of it is `"???"`, so frame lookups fail loudly until [calibration](/docs/onboarding/#calibration) replaces it with numbers. On ROS, frame `device:frame` is named `device/frame`, and URDF links appear as `device/link`.

### Type-specific fields

| `type` | Additional profile fields |
| --- | --- |
| `joint` | `model` (`format: urdf`, `path`, `base_link`, `tip_links`), `home` joint map, `limits` (`strict\|native`), `stop` (`behavior`: `hold\|halt\|controller_emergency_stop`, `affected_devices`) |
| `gripper` | `model` (`format: urdf`, `path`, `base_link`), `grip` (`joint`, `open`, `closed`), `stop` |
| `suction` | `vacuum` (`binary\|proportional`), `stop` |
| `locomotion` | `velocity` (`units`: `si\|normalized`, `axes`), `posture` (`height`, `roll`, `pitch`, `yaw`), `modes` (`accepts`, `transitions`), `limits`, `stop` |
| `rgb` | `layout: mono` with `color` geometry (`width`, `height`, `fps`, `projection`, `distortion`, `fov`), or `layout: stereo` with `left` and `right` |
| `rgbd` | `color` geometry and `depth` (`registration`: `color\|native`, `quantity`: `z\|range`, `scale_m_per_unit`, `invalid_value`, `valid_range_m`, `reliable_range_m`) |
| `imu` | `measurement` (`angular_velocity`, `linear_acceleration`, `orientation`, `magnetic_field`), `sample_rate_hz` |
| `force_torque` | `measurement` (`quantity`, `target`, `force`, `torque`), `sample_rate_hz` |
| `model` | `family`, `variant`, `implementation`, `artifacts` (`local`, `huggingface` or `url` with `sha256`), `compute` (`cpu`, `cuda`, `mps` or `remote`) |
| `world` | `bounds` (`min`, `max` in world metres), `surfaces` (`rectangle`, `polygon` or `unbounded` planes) |
| `other` | Optional `frames`; no prescribed domain fields |

## Custom ROS interfaces

Kinex builds `custom_interfaces` into every ROS [Kinex Python](/docs/workspace/#kinex-python) environment alongside standard ROS 2 packages. Commanded actuators and `world` devices also serve `stop` as `std_srvs/srv/Trigger`.

| Interface | Fields (`request --- response --- feedback`) | Used for |
| --- | --- | --- |
| `custom_interfaces/srv/Json` | `string request --- bool success, string message, string response` | Neural model services, camera geometry (`geometry`, `project`, `unproject`) and other structured device RPCs (automatically JSON-encoded by `device.service()`) |
| `custom_interfaces/action/Json` | `string request --- bool success, string message, string response --- string feedback` | Long-running goals with structured JSON arguments and feedback (`device.action()`) |
| `custom_interfaces/srv/Now` | `--- float64 time_s, float64 used_s, float64 max_s` | World clock and stepped episode budget (`await world.now()`) |
| `custom_interfaces/srv/Wait` | `float64 seconds --- bool success, string message, float64 time_s, unique_identifier_msgs/UUID[] ended` | Advancing or waiting on world time and active goals (`await world.wait()`) |
