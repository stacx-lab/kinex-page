export type ToneKey = 'devices' | 'graph' | 'skills' | 'env';

export interface MappedEndpoint {
  dir: 'ACT' | 'PUB' | 'SUB' | 'SRV';
  op: string;
  endpoint: string;
  rosType: string;
}

export interface HeroDeviceSpec {
  id: string;
  label: string;
  type: string;
  tone: ToneKey;
  side: 'left' | 'right';
  slotY: number;
  yaw: number;
  pitch: number;
  dist: number;
  node: string;
  hz: string;
  frame: string;
  waveKind: 'rgbd' | 'joint' | 'rgb' | 'gripper' | 'locomotion' | 'model';
  telemetryFmt: string;
  mappings: MappedEndpoint[];
  python: string;
  yaml: string;
}

export interface HeroRobotSpec {
  id: 'wheeled' | 'legged' | 'humanoid' | 'tabletop';
  name: string;
  shortTag: string;
  dof: string;
  defaultYaw: number;
  defaultPitch: number;
  defaultDist: number;
  devices: HeroDeviceSpec[];
}

export const heroRobots: HeroRobotSpec[] = [
  {
    id: 'wheeled',
    name: 'Wheeled Bimanual',
    shortTag: '17 DoF · Mobile dual-arm',
    dof: '17 DoF',
    defaultYaw: 0.34,
    defaultPitch: 0.2,
    defaultDist: 3.18,
    devices: [
      {
        id: 'head_camera',
        label: 'head_camera',
        type: 'rgbd',
        tone: 'devices',
        side: 'left',
        slotY: 0.11,
        yaw: 0.36,
        pitch: 0.16,
        dist: 1.38,
        node: '/kinex/head_camera',
        hz: '30 Hz',
        frame: 'torso_lift:neck → head_camera:optical',
        waveKind: 'rgbd',
        telemetryFmt: '1280×720 · depth z={v1} m · 30.0 fps',
        mappings: [
          { dir: 'PUB', op: '.read() → rgb', endpoint: '/head_camera/color/image_raw', rosType: 'sensor_msgs/msg/Image' },
          { dir: 'PUB', op: '.read() → depth', endpoint: '/head_camera/aligned_depth/image_raw', rosType: 'sensor_msgs/msg/Image' },
          { dir: 'PUB', op: '.intrinsics', endpoint: '/head_camera/camera_info', rosType: 'sensor_msgs/msg/CameraInfo' },
        ],
        python: `obs = await device('head_camera').read()
pts = lib.frames.deproject(obs.depth, obs.intrinsics, to='omni_base:base_link')`,
        yaml: `name: head_camera
type: rgbd
source: hand_eye
color: { width: 1280, height: 720, fps: 30 }
depth: { registration: color, valid_range_m: [0.2, 3.5] }`,
      },
      {
        id: 'right_arm',
        label: 'right_arm',
        type: 'joint',
        tone: 'graph',
        side: 'left',
        slotY: 0.27,
        yaw: 0.54,
        pitch: 0.2,
        dist: 1.62,
        node: '/kinex/right_arm_driver',
        hz: '200 Hz',
        frame: 'torso_lift:shoulder_r → right_arm:ee',
        waveKind: 'joint',
        telemetryFmt: 'q=[{v1}, +1.14, -1.58] rad · τ={v2} Nm',
        mappings: [
          { dir: 'ACT', op: "action('move_cartesian')", endpoint: '/right_arm/move_cartesian', rosType: 'custom_interfaces/action/Json' },
          { dir: 'ACT', op: "action('move_joint')", endpoint: '/right_arm/follow_joint_trajectory', rosType: 'FollowJointTrajectory' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/right_arm/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { dir: 'SRV', op: '.stop()', endpoint: '/right_arm/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `arm = device('right_arm')
await arm.action('move_cartesian', {'pose': pre_grasp, 'duration_s': 1.1})
await world.wait(0.4)`,
        yaml: `name: right_arm
type: joint
model: { urdf: yam_7dof.urdf, base_link: shoulder_r, tip_links: [ee] }
limits: strict
stop: { behavior: hold }`,
      },
      {
        id: 'wrist_camera',
        label: 'wrist_camera',
        type: 'rgb',
        tone: 'devices',
        side: 'left',
        slotY: 0.45,
        yaw: 0.62,
        pitch: 0.24,
        dist: 1.15,
        node: '/kinex/wrist_camera_r',
        hz: '60 Hz',
        frame: 'right_arm:ee → wrist_camera:optical',
        waveKind: 'rgb',
        telemetryFmt: '640×480 · exp={v1} ms · 60.0 fps',
        mappings: [
          { dir: 'PUB', op: '.read() → rgb', endpoint: '/wrist_camera/image_raw', rosType: 'sensor_msgs/msg/Image' },
          { dir: 'PUB', op: '.intrinsics', endpoint: '/wrist_camera/camera_info', rosType: 'sensor_msgs/msg/CameraInfo' },
          { dir: 'SRV', op: "service('configure')", endpoint: '/wrist_camera/configure', rosType: 'custom_interfaces/srv/Json' },
        ],
        python: `view = await device('wrist_camera').read()
facelets = lib.cube.inspect_face(view.rgb)`,
        yaml: `name: wrist_camera
type: rgb
layout: mono
source: hand_eye
color: { width: 640, height: 480, fps: 60 }`,
      },
      {
        id: 'right_hand',
        label: 'right_hand',
        type: 'gripper',
        tone: 'skills',
        side: 'left',
        slotY: 0.63,
        yaw: 0.44,
        pitch: 0.28,
        dist: 1.2,
        node: '/kinex/right_hand_node',
        hz: '100 Hz',
        frame: 'right_arm:ee → right_hand:palm_tcp',
        waveKind: 'gripper',
        telemetryFmt: 'aperture={v1} mm · F={v2} N · contact ✓',
        mappings: [
          { dir: 'ACT', op: "action('grasp')", endpoint: '/right_hand/gripper_cmd', rosType: 'control_msgs/action/GripperCommand' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/right_hand/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { dir: 'SRV', op: '.stop()', endpoint: '/right_hand/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('right_hand').action('grasp', {'width': 0.054, 'max_effort': 16.0})
await world.wait(0.3)`,
        yaml: `name: right_hand
type: gripper
grip: { joint: pinch_width, open: 0.09, closed: 0.0 }
frames: { palm_tcp: { parent: right_arm:ee } }`,
      },
      {
        id: 'torso_lift',
        label: 'torso_lift',
        type: 'joint',
        tone: 'graph',
        side: 'right',
        slotY: 0.18,
        yaw: -0.4,
        pitch: 0.16,
        dist: 1.82,
        node: '/kinex/torso_controller',
        hz: '100 Hz',
        frame: 'omni_base:chassis → torso_lift:spine',
        waveKind: 'joint',
        telemetryFmt: 'z_lift={v1} m · vel={v2} m/s',
        mappings: [
          { dir: 'ACT', op: "action('move_joint')", endpoint: '/torso_lift/follow_joint_trajectory', rosType: 'FollowJointTrajectory' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/torso_lift/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { dir: 'SRV', op: '.stop()', endpoint: '/torso_lift/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('torso_lift').action('move_joint', {'lift_joint': 0.38})
await world.wait(0.5)`,
        yaml: `name: torso_lift
type: joint
home: { lift_joint: 0.32 }
limits: strict`,
      },
      {
        id: 'left_arm',
        label: 'left_arm',
        type: 'joint',
        tone: 'graph',
        side: 'right',
        slotY: 0.41,
        yaw: -0.54,
        pitch: 0.2,
        dist: 1.62,
        node: '/kinex/left_arm_driver',
        hz: '200 Hz',
        frame: 'torso_lift:shoulder_l → left_arm:ee',
        waveKind: 'joint',
        telemetryFmt: 'q=[{v1}, -1.08, +1.52] rad · sync ✓',
        mappings: [
          { dir: 'ACT', op: "action('move_cartesian')", endpoint: '/left_arm/move_cartesian', rosType: 'custom_interfaces/action/Json' },
          { dir: 'ACT', op: "action('move_joint')", endpoint: '/left_arm/follow_joint_trajectory', rosType: 'FollowJointTrajectory' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/left_arm/joint_states', rosType: 'sensor_msgs/msg/JointState' },
        ],
        python: `await asyncio.gather(
    device('left_arm').action('move_cartesian', hold_pose),
    device('right_arm').action('move_cartesian', rotate_pose),
)`,
        yaml: `name: left_arm
type: joint
model: { urdf: yam_7dof.urdf, base_link: shoulder_l, tip_links: [ee] }
limits: strict`,
      },
      {
        id: 'omni_base',
        label: 'omni_base',
        type: 'locomotion',
        tone: 'env',
        side: 'right',
        slotY: 0.64,
        yaw: -0.42,
        pitch: 0.32,
        dist: 1.88,
        node: '/kinex/omni_base',
        hz: '100 Hz',
        frame: 'map → odom → omni_base:base_link',
        waveKind: 'locomotion',
        telemetryFmt: 'vx={v1} m/s · ωz={v2} rad/s · SLAM',
        mappings: [
          { dir: 'SUB', op: "action('move_planar')", endpoint: '/omni_base/cmd_vel', rosType: 'geometry_msgs/msg/TwistStamped' },
          { dir: 'PUB', op: "topic('odom')", endpoint: '/omni_base/odom', rosType: 'nav_msgs/msg/Odometry' },
          { dir: 'PUB', op: "topic('scan')", endpoint: '/omni_base/scan', rosType: 'sensor_msgs/msg/LaserScan' },
        ],
        python: `await device('omni_base').action('move_planar', {'x': 0.65, 'y': -0.10, 'yaw': 0.0})
await world.wait(0.8)`,
        yaml: `name: omni_base
type: locomotion
velocity: { units: si, axes: [vx, vy, wz] }
stop: { behavior: halt }`,
      },
    ],
  },
  {
    id: 'legged',
    name: 'Go2 + D1 Legged',
    shortTag: '18 DoF · Quadruped + arm',
    dof: '18 DoF',
    defaultYaw: 0.62,
    defaultPitch: 0.24,
    defaultDist: 3.05,
    devices: [
      {
        id: 'd1_arm',
        label: 'd1_arm',
        type: 'joint',
        tone: 'graph',
        side: 'left',
        slotY: 0.16,
        yaw: 0.58,
        pitch: 0.22,
        dist: 1.55,
        node: '/kinex/d1_arm_driver',
        hz: '200 Hz',
        frame: 'go2_base:turret → d1_arm:ee',
        waveKind: 'joint',
        telemetryFmt: '6-DoF dorsal · q₁={v1} rad · τ={v2} Nm',
        mappings: [
          { dir: 'ACT', op: "action('move_cartesian')", endpoint: '/d1_arm/move_cartesian', rosType: 'custom_interfaces/action/Json' },
          { dir: 'ACT', op: "action('move_joint')", endpoint: '/d1_arm/follow_joint_trajectory', rosType: 'FollowJointTrajectory' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/d1_arm/joint_states', rosType: 'sensor_msgs/msg/JointState' },
        ],
        python: `await device('d1_arm').action('move_cartesian', {'pose': litter_pose, 'duration_s': 0.9})
await world.wait(0.4)`,
        yaml: `name: d1_arm
type: joint
model: { urdf: unitree_d1.urdf, base_link: turret, tip_links: [ee] }
stop: { behavior: hold }`,
      },
      {
        id: 'd1_gripper',
        label: 'd1_gripper',
        type: 'gripper',
        tone: 'skills',
        side: 'left',
        slotY: 0.39,
        yaw: 0.72,
        pitch: 0.25,
        dist: 1.18,
        node: '/kinex/d1_gripper',
        hz: '100 Hz',
        frame: 'd1_arm:ee → d1_gripper:tcp',
        waveKind: 'gripper',
        telemetryFmt: 'jaw={v1} mm · F={v2} N · held ✓',
        mappings: [
          { dir: 'ACT', op: "action('grasp')", endpoint: '/d1_gripper/gripper_cmd', rosType: 'control_msgs/action/GripperCommand' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/d1_gripper/joint_states', rosType: 'sensor_msgs/msg/JointState' },
        ],
        python: `await device('d1_gripper').action('grasp', {'width': 0.018, 'max_effort': 12.0})
chk = await device('front_rgbd').read()`,
        yaml: `name: d1_gripper
type: gripper
grip: { joint: jaw_gap, open: 0.065, closed: 0.0 }`,
      },
      {
        id: 'go2_legs',
        label: 'go2_legs',
        type: 'locomotion',
        tone: 'env',
        side: 'left',
        slotY: 0.62,
        yaw: 0.55,
        pitch: 0.28,
        dist: 1.85,
        node: '/kinex/go2_sport_bridge',
        hz: '250 Hz',
        frame: 'odom → go2_legs:trunk',
        waveKind: 'locomotion',
        telemetryFmt: 'gait=trot · vx={v1} m/s · pitch={v2}°',
        mappings: [
          { dir: 'SUB', op: "action('walk_to')", endpoint: '/go2/cmd_vel', rosType: 'geometry_msgs/msg/Twist' },
          { dir: 'SRV', op: "service('posture')", endpoint: '/go2/body_pose', rosType: 'custom_interfaces/srv/Json' },
          { dir: 'PUB', op: "topic('odom')", endpoint: '/go2/odometry', rosType: 'nav_msgs/msg/Odometry' },
        ],
        python: `await device('go2_legs').action('walk_to', {'x': 1.2, 'y': -0.3, 'yaw': 0.15})
await device('go2_legs').service('posture', {'pitch': 0.18})`,
        yaml: `name: go2_legs
type: locomotion
velocity: { units: si, axes: [vx, vy, wz] }
modes: { accepts: [stand, trot, crouch] }`,
      },
      {
        id: 'front_rgbd',
        label: 'front_rgbd',
        type: 'rgbd',
        tone: 'devices',
        side: 'right',
        slotY: 0.24,
        yaw: -0.45,
        pitch: 0.2,
        dist: 1.35,
        node: '/kinex/go2_front_cam',
        hz: '30 Hz',
        frame: 'go2_legs:snout → front_rgbd:optical',
        waveKind: 'rgbd',
        telemetryFmt: '1280×720 · target z={v1} m · 30 fps',
        mappings: [
          { dir: 'PUB', op: '.read() → rgb', endpoint: '/front_rgbd/color/image_raw', rosType: 'sensor_msgs/msg/Image' },
          { dir: 'PUB', op: '.read() → depth', endpoint: '/front_rgbd/depth/image_raw', rosType: 'sensor_msgs/msg/Image' },
        ],
        python: `scan = await device('front_rgbd').read()
goal = lib.nav.relocate_swept_target(scan.rgb, scan.depth)`,
        yaml: `name: front_rgbd
type: rgbd
color: { width: 1280, height: 720, fps: 30 }`,
      },
      {
        id: 'dome_lidar',
        label: 'dome_lidar',
        type: 'imu',
        tone: 'devices',
        side: 'right',
        slotY: 0.52,
        yaw: -0.52,
        pitch: 0.26,
        dist: 1.42,
        node: '/kinex/unitree_lidar_l1',
        hz: '200 Hz',
        frame: 'map → go2_legs:lidar_link',
        waveKind: 'locomotion',
        telemetryFmt: '4D pointcloud · IMU {v1} rad/s · 200 Hz',
        mappings: [
          { dir: 'PUB', op: "topic('cloud')", endpoint: '/utlidar/cloud', rosType: 'sensor_msgs/msg/PointCloud2' },
          { dir: 'PUB', op: "topic('imu')", endpoint: '/utlidar/imu', rosType: 'sensor_msgs/msg/Imu' },
        ],
        python: `imu = await device('dome_lidar').topic('imu').next()
pose = await lib.frames.lookup('map', 'go2_legs:trunk')`,
        yaml: `name: dome_lidar
type: imu
sample_rate_hz: 200
frames: { lidar_link: { parent: go2_legs:trunk } }`,
      },
    ],
  },
  {
    id: 'humanoid',
    name: 'Dexterous Humanoid',
    shortTag: '52 DoF · Whole-body + hands',
    dof: '52 DoF',
    defaultYaw: 0.32,
    defaultPitch: 0.18,
    defaultDist: 3.28,
    devices: [
      {
        id: 'head_stereo',
        label: 'head_stereo',
        type: 'rgbd',
        tone: 'devices',
        side: 'left',
        slotY: 0.12,
        yaw: 0.36,
        pitch: 0.15,
        dist: 1.32,
        node: '/kinex/humanoid_vision',
        hz: '60 Hz',
        frame: 'waist_3d:neck → head_stereo:left_opt',
        waveKind: 'rgbd',
        telemetryFmt: 'stereo disparity · z={v1} m · 60 fps',
        mappings: [
          { dir: 'PUB', op: '.read() → stereo', endpoint: '/head_stereo/left/image_rect', rosType: 'sensor_msgs/msg/Image' },
          { dir: 'PUB', op: '.read() → depth', endpoint: '/head_stereo/depth', rosType: 'sensor_msgs/msg/Image' },
        ],
        python: `obs = await device('head_stereo').read()
obj = await device('sam3').service('segment', {'prompt': 'tool'})`,
        yaml: `name: head_stereo
type: rgbd
source: stereo
color: { width: 1280, height: 800, fps: 60 }`,
      },
      {
        id: 'arm_right_7d',
        label: 'arm_right_7d',
        type: 'joint',
        tone: 'graph',
        side: 'left',
        slotY: 0.35,
        yaw: 0.55,
        pitch: 0.2,
        dist: 1.56,
        node: '/kinex/wb_right_arm',
        hz: '500 Hz',
        frame: 'waist_3d:clavicle_r → arm_right_7d:wrist',
        waveKind: 'joint',
        telemetryFmt: '7-DoF quasi-direct · q₂={v1} · τ={v2} Nm',
        mappings: [
          { dir: 'ACT', op: "action('move_cartesian')", endpoint: '/arm_right_7d/cartesian_ik', rosType: 'custom_interfaces/action/Json' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/arm_right_7d/joint_states', rosType: 'sensor_msgs/msg/JointState' },
        ],
        python: `await device('arm_right_7d').action('move_cartesian', {'pose': grasp_frame})
await world.wait(0.35)`,
        yaml: `name: arm_right_7d
type: joint
limits: strict
stop: { behavior: hold }`,
      },
      {
        id: 'dex_hand_22d',
        label: 'dex_hand_22d',
        type: 'joint',
        tone: 'skills',
        side: 'left',
        slotY: 0.58,
        yaw: 0.5,
        pitch: 0.26,
        dist: 1.15,
        node: '/kinex/sharpa_hand_r',
        hz: '200 Hz',
        frame: 'arm_right_7d:wrist → dex_hand_22d:palm',
        waveKind: 'gripper',
        telemetryFmt: '22-DoF 5-finger · pinch={v1} · F={v2} N',
        mappings: [
          { dir: 'ACT', op: "action('move_joint')", endpoint: '/dex_hand_22d/finger_trajectory', rosType: 'FollowJointTrajectory' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/dex_hand_22d/joint_states', rosType: 'sensor_msgs/msg/JointState' },
        ],
        python: `synergy = lib.hands.tripod_grasp(aperture=0.04)
await device('dex_hand_22d').action('move_joint', synergy)`,
        yaml: `name: dex_hand_22d
type: joint
model: { urdf: hand_22dof.urdf, base_link: palm, tip_links: [thumb, index, mid, ring, pinky] }`,
      },
      {
        id: 'waist_3d',
        label: 'waist_3d',
        type: 'joint',
        tone: 'graph',
        side: 'right',
        slotY: 0.18,
        yaw: -0.42,
        pitch: 0.16,
        dist: 1.65,
        node: '/kinex/torso_waist',
        hz: '250 Hz',
        frame: 'biped_legs:pelvis → waist_3d:chest',
        waveKind: 'joint',
        telemetryFmt: 'yaw/roll/pitch · pitch={v1} rad · 250 Hz',
        mappings: [
          { dir: 'ACT', op: "action('move_joint')", endpoint: '/waist_3d/follow_joint_trajectory', rosType: 'FollowJointTrajectory' },
          { dir: 'PUB', op: "topic('imu')", endpoint: '/waist_3d/torso_imu', rosType: 'sensor_msgs/msg/Imu' },
        ],
        python: `await device('waist_3d').action('move_joint', {'waist_pitch': 0.22, 'waist_yaw': -0.1})`,
        yaml: `name: waist_3d
type: joint
home: { waist_yaw: 0.0, waist_pitch: 0.0, waist_roll: 0.0 }`,
      },
      {
        id: 'arm_left_7d',
        label: 'arm_left_7d',
        type: 'joint',
        tone: 'graph',
        side: 'right',
        slotY: 0.39,
        yaw: -0.55,
        pitch: 0.2,
        dist: 1.56,
        node: '/kinex/wb_left_arm',
        hz: '500 Hz',
        frame: 'waist_3d:clavicle_l → arm_left_7d:wrist',
        waveKind: 'joint',
        telemetryFmt: 'bimanual sync · q₂={v1} · τ={v2} Nm',
        mappings: [
          { dir: 'ACT', op: "action('move_cartesian')", endpoint: '/arm_left_7d/cartesian_ik', rosType: 'custom_interfaces/action/Json' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/arm_left_7d/joint_states', rosType: 'sensor_msgs/msg/JointState' },
        ],
        python: `await asyncio.gather(
    device('arm_left_7d').action('move_cartesian', support_pose),
    device('arm_right_7d').action('move_cartesian', tool_pose),
)`,
        yaml: `name: arm_left_7d
type: joint
limits: strict
stop: { behavior: hold }`,
      },
      {
        id: 'biped_legs',
        label: 'biped_legs',
        type: 'locomotion',
        tone: 'env',
        side: 'right',
        slotY: 0.61,
        yaw: -0.44,
        pitch: 0.24,
        dist: 1.92,
        node: '/kinex/wb_locomotion',
        hz: '500 Hz',
        frame: 'odom → biped_legs:pelvis',
        waveKind: 'locomotion',
        telemetryFmt: '12-DoF biped CoM · z={v1} m · ZMP stable',
        mappings: [
          { dir: 'SUB', op: "action('step_vel')", endpoint: '/biped_legs/cmd_vel', rosType: 'geometry_msgs/msg/TwistStamped' },
          { dir: 'SRV', op: "service('squat_height')", endpoint: '/biped_legs/pelvis_height', rosType: 'custom_interfaces/srv/Json' },
          { dir: 'PUB', op: "topic('odom')", endpoint: '/biped_legs/odometry', rosType: 'nav_msgs/msg/Odometry' },
        ],
        python: `await device('biped_legs').service('squat_height', {'z_m': 0.78})
await world.wait(0.6)`,
        yaml: `name: biped_legs
type: locomotion
posture: { height: [0.55, 0.96] }
stop: { behavior: hold }`,
      },
    ],
  },
  {
    id: 'tabletop',
    name: 'Franka + SAM3 Cell',
    shortTag: '8 DoF · Arm + neural vision',
    dof: '8 DoF + GPU',
    defaultYaw: 0.44,
    defaultPitch: 0.25,
    defaultDist: 3.0,
    devices: [
      {
        id: 'overhead_cam',
        label: 'overhead_cam',
        type: 'rgbd',
        tone: 'devices',
        side: 'left',
        slotY: 0.14,
        yaw: 0.42,
        pitch: 0.2,
        dist: 1.48,
        node: '/kinex/gantry_rgbd',
        hz: '30 Hz',
        frame: 'world:table → overhead_cam:optical',
        waveKind: 'rgbd',
        telemetryFmt: 'extrinsics checkerboard · z={v1} m',
        mappings: [
          { dir: 'PUB', op: '.read() → rgb+depth', endpoint: '/overhead_cam/rgbd', rosType: 'sensor_msgs/msg/Image' },
          { dir: 'PUB', op: '.intrinsics', endpoint: '/overhead_cam/camera_info', rosType: 'sensor_msgs/msg/CameraInfo' },
        ],
        python: `scene = await device('overhead_cam').read()
masks = await device('sam3_vision').service('predict', {'prompt': 'blue block'})`,
        yaml: `name: overhead_cam
type: rgbd
source: charuco
frames: { optical: { parent: world:table } }`,
      },
      {
        id: 'fr3_arm',
        label: 'fr3_arm',
        type: 'joint',
        tone: 'graph',
        side: 'left',
        slotY: 0.40,
        yaw: 0.52,
        pitch: 0.22,
        dist: 1.62,
        node: '/kinex/franka_ros2_ctl',
        hz: '1000 Hz',
        frame: 'world:table → fr3_arm:flange',
        waveKind: 'joint',
        telemetryFmt: '1 kHz impedance · q₄={v1} rad · Fext={v2} N',
        mappings: [
          { dir: 'ACT', op: "action('move_cartesian')", endpoint: '/fr3_arm/cartesian_impedance', rosType: 'custom_interfaces/action/Json' },
          { dir: 'ACT', op: "action('move_joint')", endpoint: '/fr3_arm/joint_trajectory', rosType: 'FollowJointTrajectory' },
          { dir: 'PUB', op: "topic('joint_states')", endpoint: '/fr3_arm/joint_states', rosType: 'sensor_msgs/msg/JointState' },
        ],
        python: `await device('fr3_arm').action('move_cartesian', {'pose': pick_pose, 'speed': 0.15})
await world.wait(0.4)`,
        yaml: `name: fr3_arm
type: joint
model: { urdf: fr3.urdf, base_link: link0, tip_links: [flange] }
limits: strict`,
      },
      {
        id: 'sam3_vision',
        label: 'sam3_vision',
        type: 'model',
        tone: 'skills',
        side: 'right',
        slotY: 0.2,
        yaw: -0.48,
        pitch: 0.24,
        dist: 1.38,
        node: '/kinex/sam3_server',
        hz: 'CUDA GPU',
        frame: 'open-vocab segmentation + 3D mask lift',
        waveKind: 'model',
        telemetryFmt: 'mask IoU={v1} · latency={v2} ms · CUDA',
        mappings: [
          { dir: 'SRV', op: "service('predict')", endpoint: '/sam3_vision/predict', rosType: 'custom_interfaces/srv/Json' },
          { dir: 'SUB', op: 'camera_stream', endpoint: '/overhead_cam/color/image_raw', rosType: 'sensor_msgs/msg/Image' },
        ],
        python: `res = await device('sam3_vision').service('predict', {
    'camera': 'overhead_cam', 'text': 'anything containing blue'
})`,
        yaml: `name: sam3_vision
type: model
family: sam3
compute: cuda`,
      },
      {
        id: 'wrist_rgbd',
        label: 'wrist_rgbd',
        type: 'rgbd',
        tone: 'devices',
        side: 'right',
        slotY: 0.44,
        yaw: -0.5,
        pitch: 0.24,
        dist: 1.24,
        node: '/kinex/wrist_d405',
        hz: '60 Hz',
        frame: 'fr3_arm:flange → wrist_rgbd:optical',
        waveKind: 'rgbd',
        telemetryFmt: 'close-range D405 · z={v1} m · 60 fps',
        mappings: [
          { dir: 'PUB', op: '.read() → rgb+depth', endpoint: '/wrist_rgbd/aligned_depth', rosType: 'sensor_msgs/msg/Image' },
        ],
        python: `close = await device('wrist_rgbd').read()
yaw = lib.grasp.principal_axis_from_depth(close.depth)`,
        yaml: `name: wrist_rgbd
type: rgbd
source: hand_eye
depth: { valid_range_m: [0.07, 0.5] }`,
      },
      {
        id: 'force_gripper',
        label: 'force_gripper',
        type: 'gripper',
        tone: 'skills',
        side: 'right',
        slotY: 0.66,
        yaw: -0.42,
        pitch: 0.28,
        dist: 1.22,
        node: '/kinex/franka_hand',
        hz: '100 Hz',
        frame: 'fr3_arm:flange → force_gripper:tcp',
        waveKind: 'gripper',
        telemetryFmt: 'width={v1} mm · F={v2} N · slip=0',
        mappings: [
          { dir: 'ACT', op: "action('grasp')", endpoint: '/force_gripper/grasp', rosType: 'control_msgs/action/GripperCommand' },
          { dir: 'PUB', op: "topic('wrench')", endpoint: '/fr3_arm/wrist_wrench', rosType: 'geometry_msgs/msg/WrenchStamped' },
        ],
        python: `await device('force_gripper').action('grasp', {'width': 0.036, 'force': 20.0})
await world.wait(0.25)`,
        yaml: `name: force_gripper
type: gripper
grip: { joint: finger_width, open: 0.08, closed: 0.0 }`,
      },
    ],
  },
];
