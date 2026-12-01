---
title: Profiles and ROS interfaces
description: Field schemas for workspace.yaml and devices/<name>/profile.yaml across all 11 device types, plus Kinex's custom ROS 2 interfaces.
group: Reference
order: 50
label: Profiles & ROS interfaces
sources: ["packages/core/src/device/profile/schema.ts", "packages/core/src/device/profile/common.ts", "packages/core/src/device/profile/operations.ts", "packages/core/src/device/profile/*.ts", "packages/core/assets/ros/custom_interfaces"]
---

Every robot and device in a workspace is described on disk by schema-validated YAML and connected on the wire through typed ROS 2 interfaces. For conceptual design, see [Devices](/docs/devices/); for directory layout, `kinex.json` and permissions, see [Workspace & settings](/docs/workspace/).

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
```

- **`identity`.** Declares `id`, `name`, `kind` (`arm`, `mobile`, `quadruped`, `humanoid` or `other`) and `model` (`"???"` until known).
- **`safety.keep_out_zones`.** Axis-aligned `{ min: [x, y, z], max: [x, y, z] }` boxes in metres checked during planning and onboarding.
- **`source`.** Provenance tag (`user`, `calibration`, `introspected`, `default` or `unknown`) tracked per section.

## Device profiles

Each `.kinex/devices/<name>/profile.yaml` validates against a strict schema discriminated by `type`.

### Common fields

| Field | Holds |
| --- | --- |
| `name`, `type`, `description` | Device identifier, schema discriminator and capability summary |
| `loaded` | Whether `/load all` and session startup connect this device (`true` by default) |
| `source`, `calibrated_at`, `method` | Provenance (`unknown`, `factory`, `introspection`, `manual`, `hand_eye`, `tcp_pivot`, `checkerboard`, `charuco`, `stereo`, `bias`, `plane_fit`, ...) and ISO timestamp |
| `runtime` | Optional ROS 2 runtime (`domain_id`, `namespace`, `nodes: [{ entry, factory }]`, `interpreter`, `overlays`, `ready_timeout_s`; use `nodes: []` for external stacks) |
| `operations` | Named `topic`, `service` and `action` endpoints (`direction`: `input\|output`, `endpoint`, ROS `type`, `qos` and `timeout_s`) |
| `frames` | Local `tf2` frames (`parent` as `device:frame` or `null`, `translation_m` and unit quaternion `rotation_xyzw`) |

Any unmeasured physical parameter or transform component is written explicitly as `"???"`. Kinex omits `"???"` transforms from `/tf_static` so frame lookups fail loudly until [calibration](/docs/onboarding/#calibration) replaces them with numbers.

### Type-specific fields

| `type` | Additional profile fields |
| --- | --- |
| `joint` | `model` (`urdf`, `base_link`, `tip_links`), `home` joint map, `limits` (`strict\|native`), `stop` (`behavior`: `hold\|halt\|controller_emergency_stop`, `affected_devices`) |
| `gripper` | `model` (`urdf`, `base_link`), `grip` (`joint`, `open`, `closed`), `stop` |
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
| `custom_interfaces/srv/Json` | `string request --- bool success, string message, string response` | Neural model services and structured device RPCs (automatically JSON-encoded by `device.service()`) |
| `custom_interfaces/action/Json` | `string request --- bool success, string message, string response --- string feedback` | Long-running goals with structured JSON arguments and feedback (`device.action()`) |
| `custom_interfaces/srv/Now` | `--- float64 time_s, float64 used_s, float64 max_s` | World clock and stepped episode budget (`await world.now()`) |
| `custom_interfaces/srv/Wait` | `float64 seconds --- bool success, string message, float64 time_s, unique_identifier_msgs/UUID[] ended` | Advancing or waiting on world time and active goals (`await world.wait()`) |
