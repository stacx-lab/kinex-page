export type ToneKey = 'devices' | 'graph' | 'skills' | 'env';

export type RosKind = 'topic' | 'service' | 'action';

export interface MappedEndpoint {
  rosKind: RosKind;
  /** Direction for ROS 2 topics: device output stream vs. command input. */
  dir?: 'out' | 'in';
  op: string;
  endpoint: string;
  rosType: string;
}

export interface HeroDeviceSpec {
  id: string;
  label: string;
  type: string;
  tone: ToneKey;
  node: string;
  hz: string;
  frame: string;
  /** Local-space translation applied when the robot is in exploded view. */
  explodeOffset: [number, number, number];
  /** Structural parent device ID used to draw exploded assembly guides. */
  parentDev?: string;
  mappings: MappedEndpoint[];
  python: string;
}

export interface HeroRobotSpec {
  id: 'wheeled' | 'legged' | 'humanoid' | 'tabletop';
  name: string;
  shortLabel: string;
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
    shortLabel: 'Wheeled',
    shortTag: '17 DoF · Mobile dual-arm',
    dof: '17 DoF',
    defaultYaw: 0.34,
    defaultPitch: 0.2,
    defaultDist: 3.05,
    devices: [
      {
        id: 'head_camera',
        label: 'head_camera',
        type: 'rgbd',
        tone: 'devices',
        node: '/kinex/head_camera',
        hz: '30 Hz',
        frame: 'torso_lift:neck → head_camera:optical',
        explodeOffset: [0, 0.38, 0.08],
        parentDev: 'torso_lift',
        mappings: [
          { rosKind: 'topic', dir: 'out', op: 'color', endpoint: '/head_camera/color/image_raw', rosType: 'sensor_msgs/msg/Image' },
          { rosKind: 'topic', dir: 'out', op: 'depth', endpoint: '/head_camera/aligned_depth/image_raw', rosType: 'sensor_msgs/msg/Image' },
          { rosKind: 'topic', dir: 'out', op: 'camera_info', endpoint: '/head_camera/camera_info', rosType: 'sensor_msgs/msg/CameraInfo' },
          { rosKind: 'service', op: 'configure', endpoint: '/head_camera/configure', rosType: 'custom_interfaces/srv/Json' },
        ],
        python: `rgb = await device('head_camera').topic('color').next()
depth = await device('head_camera').topic('depth').next()`,
      },
      {
        id: 'right_arm',
        label: 'right_arm',
        type: 'joint',
        tone: 'graph',
        node: '/kinex/right_arm_driver',
        hz: '200 Hz',
        frame: 'torso_lift:shoulder_r → right_arm:ee',
        explodeOffset: [-0.40, 0.06, 0.04],
        parentDev: 'torso_lift',
        mappings: [
          { rosKind: 'action', op: 'move_cartesian', endpoint: '/right_arm/move_cartesian', rosType: 'custom_interfaces/action/Json' },
          { rosKind: 'action', op: 'move_joint', endpoint: '/right_arm/follow_joint_trajectory', rosType: 'control_msgs/action/FollowJointTrajectory' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/right_arm/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/right_arm/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `arm = device('right_arm')
await arm.action('move_cartesian')(pose=grasp)`,
      },
      {
        id: 'wrist_camera',
        label: 'wrist_camera',
        type: 'rgb',
        tone: 'devices',
        node: '/kinex/wrist_camera_r',
        hz: '60 Hz',
        frame: 'right_arm:ee → wrist_camera:optical',
        explodeOffset: [-0.74, 0.14, 0.34],
        parentDev: 'right_arm',
        mappings: [
          { rosKind: 'topic', dir: 'out', op: 'color', endpoint: '/wrist_camera/image_raw', rosType: 'sensor_msgs/msg/Image' },
          { rosKind: 'topic', dir: 'out', op: 'camera_info', endpoint: '/wrist_camera/camera_info', rosType: 'sensor_msgs/msg/CameraInfo' },
          { rosKind: 'service', op: 'configure', endpoint: '/wrist_camera/configure', rosType: 'custom_interfaces/srv/Json' },
        ],
        python: `cam = device('wrist_camera')
img = await cam.topic('color').next()`,
      },
      {
        id: 'right_hand',
        label: 'right_hand',
        type: 'gripper',
        tone: 'skills',
        node: '/kinex/right_hand_node',
        hz: '100 Hz',
        frame: 'right_arm:ee → right_hand:palm_tcp',
        explodeOffset: [-0.56, -0.38, 0.18],
        parentDev: 'right_arm',
        mappings: [
          { rosKind: 'action', op: 'grasp', endpoint: '/right_hand/gripper_cmd', rosType: 'control_msgs/action/GripperCommand' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/right_hand/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/right_hand/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `hand = device('right_hand')
await hand.action('grasp')(width=0.054)`,
      },
      {
        id: 'torso_lift',
        label: 'torso_lift',
        type: 'joint',
        tone: 'graph',
        node: '/kinex/torso_controller',
        hz: '100 Hz',
        frame: 'omni_base:chassis → torso_lift:spine',
        explodeOffset: [0, 0.08, -0.05],
        parentDev: 'omni_base',
        mappings: [
          { rosKind: 'action', op: 'move_joint', endpoint: '/torso_lift/follow_joint_trajectory', rosType: 'control_msgs/action/FollowJointTrajectory' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/torso_lift/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/torso_lift/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `torso = device('torso_lift')
await torso.action('move_joint')(lift=0.38)`,
      },
      {
        id: 'left_arm',
        label: 'left_arm',
        type: 'joint',
        tone: 'graph',
        node: '/kinex/left_arm_driver',
        hz: '200 Hz',
        frame: 'torso_lift:shoulder_l → left_arm:ee',
        explodeOffset: [0.44, 0.06, 0.04],
        parentDev: 'torso_lift',
        mappings: [
          { rosKind: 'action', op: 'move_cartesian', endpoint: '/left_arm/move_cartesian', rosType: 'custom_interfaces/action/Json' },
          { rosKind: 'action', op: 'move_joint', endpoint: '/left_arm/follow_joint_trajectory', rosType: 'control_msgs/action/FollowJointTrajectory' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/left_arm/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/left_arm/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `g_l = device('left_arm').action('move_cartesian')(pose=hold)
g_r = device('right_arm').action('move_cartesian')(pose=turn)
await asyncio.gather(g_l, g_r)`,
      },
      {
        id: 'omni_base',
        label: 'omni_base',
        type: 'locomotion',
        tone: 'env',
        node: '/kinex/omni_base',
        hz: '100 Hz',
        frame: 'map → odom → omni_base:base_link',
        explodeOffset: [0, -0.36, 0],
        mappings: [
          { rosKind: 'topic', dir: 'in', op: 'cmd_vel', endpoint: '/omni_base/cmd_vel', rosType: 'geometry_msgs/msg/TwistStamped' },
          { rosKind: 'topic', dir: 'out', op: 'odom', endpoint: '/omni_base/odom', rosType: 'nav_msgs/msg/Odometry' },
          { rosKind: 'topic', dir: 'out', op: 'scan', endpoint: '/omni_base/scan', rosType: 'sensor_msgs/msg/LaserScan' },
          { rosKind: 'service', op: 'stop', endpoint: '/omni_base/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `base = device('omni_base')
await base.topic('cmd_vel').publish(linear_x=0.35)`,
      },
    ],
  },
  {
    id: 'legged',
    name: 'Go2 + D1 Legged',
    shortLabel: 'Quadruped',
    shortTag: '18 DoF · Quadruped + arm',
    dof: '18 DoF',
    defaultYaw: 0.62,
    defaultPitch: 0.24,
    defaultDist: 2.95,
    devices: [
      {
        id: 'd1_arm',
        label: 'd1_arm',
        type: 'joint',
        tone: 'graph',
        node: '/kinex/d1_arm_driver',
        hz: '200 Hz',
        frame: 'go2_base:turret → d1_arm:ee',
        explodeOffset: [0, 0.34, -0.06],
        parentDev: 'go2_legs',
        mappings: [
          { rosKind: 'action', op: 'move_cartesian', endpoint: '/d1_arm/move_cartesian', rosType: 'custom_interfaces/action/Json' },
          { rosKind: 'action', op: 'move_joint', endpoint: '/d1_arm/follow_joint_trajectory', rosType: 'control_msgs/action/FollowJointTrajectory' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/d1_arm/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/d1_arm/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('d1_arm').action('move_cartesian')(pose=litter_pose, duration_s=0.9)`,
      },
      {
        id: 'd1_gripper',
        label: 'd1_gripper',
        type: 'gripper',
        tone: 'skills',
        node: '/kinex/d1_gripper',
        hz: '100 Hz',
        frame: 'd1_arm:ee → d1_gripper:tcp',
        explodeOffset: [0, 0.58, 0.24],
        parentDev: 'd1_arm',
        mappings: [
          { rosKind: 'action', op: 'grasp', endpoint: '/d1_gripper/gripper_cmd', rosType: 'control_msgs/action/GripperCommand' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/d1_gripper/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/d1_gripper/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('d1_gripper').action('grasp')(width=0.018, max_effort=12.0)`,
      },
      {
        id: 'go2_legs',
        label: 'go2_legs',
        type: 'locomotion',
        tone: 'env',
        node: '/kinex/go2_sport_bridge',
        hz: '250 Hz',
        frame: 'odom → go2_legs:trunk',
        explodeOffset: [0, -0.24, -0.06],
        mappings: [
          { rosKind: 'topic', dir: 'in', op: 'cmd_vel', endpoint: '/go2/cmd_vel', rosType: 'geometry_msgs/msg/Twist' },
          { rosKind: 'service', op: 'posture', endpoint: '/go2/body_pose', rosType: 'custom_interfaces/srv/Json' },
          { rosKind: 'topic', dir: 'out', op: 'odom', endpoint: '/go2/odometry', rosType: 'nav_msgs/msg/Odometry' },
          { rosKind: 'service', op: 'stop', endpoint: '/go2/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('go2_legs').topic('cmd_vel').publish(linear_x=0.4)
await device('go2_legs').service('posture')(pitch=0.18)`,
      },
      {
        id: 'front_rgbd',
        label: 'front_rgbd',
        type: 'rgbd',
        tone: 'devices',
        node: '/kinex/go2_front_cam',
        hz: '30 Hz',
        frame: 'go2_legs:snout → front_rgbd:optical',
        explodeOffset: [0, -0.04, 0.42],
        parentDev: 'go2_legs',
        mappings: [
          { rosKind: 'topic', dir: 'out', op: 'color', endpoint: '/front_rgbd/color/image_raw', rosType: 'sensor_msgs/msg/Image' },
          { rosKind: 'topic', dir: 'out', op: 'depth', endpoint: '/front_rgbd/depth/image_raw', rosType: 'sensor_msgs/msg/Image' },
          { rosKind: 'topic', dir: 'out', op: 'camera_info', endpoint: '/front_rgbd/camera_info', rosType: 'sensor_msgs/msg/CameraInfo' },
        ],
        python: `rgb = await device('front_rgbd').topic('color').next()
depth = await device('front_rgbd').topic('depth').next()`,
      },
      {
        id: 'dome_lidar',
        label: 'dome_lidar',
        type: 'imu',
        tone: 'devices',
        node: '/kinex/unitree_lidar_l1',
        hz: '200 Hz',
        frame: 'map → go2_legs:lidar_link',
        explodeOffset: [0, 0.28, 0.34],
        parentDev: 'go2_legs',
        mappings: [
          { rosKind: 'topic', dir: 'out', op: 'cloud', endpoint: '/utlidar/cloud', rosType: 'sensor_msgs/msg/PointCloud2' },
          { rosKind: 'topic', dir: 'out', op: 'imu', endpoint: '/utlidar/imu', rosType: 'sensor_msgs/msg/Imu' },
        ],
        python: `imu = await device('dome_lidar').topic('imu').next()
cloud = await device('dome_lidar').topic('cloud').next()`,
      },
    ],
  },
  {
    id: 'humanoid',
    name: 'Dexterous Humanoid',
    shortLabel: 'Humanoid',
    shortTag: '52 DoF · Whole-body + hands',
    dof: '52 DoF',
    defaultYaw: 0.32,
    defaultPitch: 0.18,
    defaultDist: 3.15,
    devices: [
      {
        id: 'head_stereo',
        label: 'head_stereo',
        type: 'rgbd',
        tone: 'devices',
        node: '/kinex/humanoid_vision',
        hz: '60 Hz',
        frame: 'waist_3d:neck → head_stereo:left_opt',
        explodeOffset: [0, 0.36, 0.06],
        parentDev: 'waist_3d',
        mappings: [
          { rosKind: 'topic', dir: 'out', op: 'stereo_left', endpoint: '/head_stereo/left/image_rect', rosType: 'sensor_msgs/msg/Image' },
          { rosKind: 'topic', dir: 'out', op: 'depth', endpoint: '/head_stereo/depth', rosType: 'sensor_msgs/msg/Image' },
          { rosKind: 'topic', dir: 'out', op: 'camera_info', endpoint: '/head_stereo/camera_info', rosType: 'sensor_msgs/msg/CameraInfo' },
        ],
        python: `img = await device('head_stereo').topic('stereo_left').next()
depth = await device('head_stereo').topic('depth').next()`,
      },
      {
        id: 'arm_right_7d',
        label: 'arm_right_7d',
        type: 'joint',
        tone: 'graph',
        node: '/kinex/wb_right_arm',
        hz: '500 Hz',
        frame: 'waist_3d:clavicle_r → arm_right_7d:wrist',
        explodeOffset: [-0.40, 0.08, 0.04],
        parentDev: 'waist_3d',
        mappings: [
          { rosKind: 'action', op: 'move_cartesian', endpoint: '/arm_right_7d/cartesian_ik', rosType: 'custom_interfaces/action/Json' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/arm_right_7d/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/arm_right_7d/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('arm_right_7d').action('move_cartesian')(pose=grasp_frame)`,
      },
      {
        id: 'dex_hand_22d',
        label: 'dex_hand_22d',
        type: 'joint',
        tone: 'skills',
        node: '/kinex/sharpa_hand_r',
        hz: '200 Hz',
        frame: 'arm_right_7d:wrist → dex_hand_22d:palm',
        explodeOffset: [-0.58, -0.30, 0.16],
        parentDev: 'arm_right_7d',
        mappings: [
          { rosKind: 'action', op: 'move_joint', endpoint: '/dex_hand_22d/finger_trajectory', rosType: 'control_msgs/action/FollowJointTrajectory' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/dex_hand_22d/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/dex_hand_22d/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `synergy = lib.hands.tripod_grasp(aperture=0.04)
await device('dex_hand_22d').action('move_joint')(joints=synergy)`,
      },
      {
        id: 'waist_3d',
        label: 'waist_3d',
        type: 'joint',
        tone: 'graph',
        node: '/kinex/torso_waist',
        hz: '250 Hz',
        frame: 'biped_legs:pelvis → waist_3d:chest',
        explodeOffset: [0, 0.08, 0],
        parentDev: 'biped_legs',
        mappings: [
          { rosKind: 'action', op: 'move_joint', endpoint: '/waist_3d/follow_joint_trajectory', rosType: 'control_msgs/action/FollowJointTrajectory' },
          { rosKind: 'topic', dir: 'out', op: 'imu', endpoint: '/waist_3d/torso_imu', rosType: 'sensor_msgs/msg/Imu' },
          { rosKind: 'service', op: 'stop', endpoint: '/waist_3d/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('waist_3d').action('move_joint')(waist_pitch=0.22, waist_yaw=-0.1)`,
      },
      {
        id: 'arm_left_7d',
        label: 'arm_left_7d',
        type: 'joint',
        tone: 'graph',
        node: '/kinex/wb_left_arm',
        hz: '500 Hz',
        frame: 'waist_3d:clavicle_l → arm_left_7d:wrist',
        explodeOffset: [0.40, 0.08, 0.04],
        parentDev: 'waist_3d',
        mappings: [
          { rosKind: 'action', op: 'move_cartesian', endpoint: '/arm_left_7d/cartesian_ik', rosType: 'custom_interfaces/action/Json' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/arm_left_7d/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/arm_left_7d/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await asyncio.gather(
    device('arm_left_7d').action('move_cartesian')(pose=support_pose),
    device('arm_right_7d').action('move_cartesian')(pose=tool_pose),
)`,
      },
      {
        id: 'biped_legs',
        label: 'biped_legs',
        type: 'locomotion',
        tone: 'env',
        node: '/kinex/wb_locomotion',
        hz: '500 Hz',
        frame: 'odom → biped_legs:pelvis',
        explodeOffset: [0, -0.34, 0],
        mappings: [
          { rosKind: 'topic', dir: 'in', op: 'cmd_vel', endpoint: '/biped_legs/cmd_vel', rosType: 'geometry_msgs/msg/TwistStamped' },
          { rosKind: 'service', op: 'squat_height', endpoint: '/biped_legs/pelvis_height', rosType: 'custom_interfaces/srv/Json' },
          { rosKind: 'topic', dir: 'out', op: 'odom', endpoint: '/biped_legs/odometry', rosType: 'nav_msgs/msg/Odometry' },
          { rosKind: 'service', op: 'stop', endpoint: '/biped_legs/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('biped_legs').service('squat_height')(z_m=0.78)
await device('biped_legs').topic('cmd_vel').publish(linear_x=0.25)`,
      },
    ],
  },
  {
    id: 'tabletop',
    name: 'Franka + SAM3 Cell',
    shortLabel: 'Tabletop',
    shortTag: '8 DoF · Arm + neural vision',
    dof: '8 DoF + GPU',
    defaultYaw: 0.44,
    defaultPitch: 0.25,
    defaultDist: 2.9,
    devices: [
      {
        id: 'overhead_cam',
        label: 'overhead_cam',
        type: 'rgbd',
        tone: 'devices',
        node: '/kinex/gantry_rgbd',
        hz: '30 Hz',
        frame: 'world:table → overhead_cam:optical',
        explodeOffset: [0, 0.30, 0.04],
        parentDev: 'env_gantry',
        mappings: [
          { rosKind: 'topic', dir: 'out', op: 'color_depth', endpoint: '/overhead_cam/rgbd', rosType: 'sensor_msgs/msg/Image' },
          { rosKind: 'topic', dir: 'out', op: 'camera_info', endpoint: '/overhead_cam/camera_info', rosType: 'sensor_msgs/msg/CameraInfo' },
        ],
        python: `obs = await device('overhead_cam').topic('color_depth').next()`,
      },
      {
        id: 'fr3_arm',
        label: 'fr3_arm',
        type: 'joint',
        tone: 'graph',
        node: '/kinex/franka_ros2_ctl',
        hz: '1000 Hz',
        frame: 'world:table → fr3_arm:flange',
        explodeOffset: [-0.26, 0.14, -0.04],
        parentDev: 'env_floor',
        mappings: [
          { rosKind: 'action', op: 'move_cartesian', endpoint: '/fr3_arm/cartesian_impedance', rosType: 'custom_interfaces/action/Json' },
          { rosKind: 'action', op: 'move_joint', endpoint: '/fr3_arm/joint_trajectory', rosType: 'control_msgs/action/FollowJointTrajectory' },
          { rosKind: 'topic', dir: 'out', op: 'joint_states', endpoint: '/fr3_arm/joint_states', rosType: 'sensor_msgs/msg/JointState' },
          { rosKind: 'service', op: 'stop', endpoint: '/fr3_arm/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('fr3_arm').action('move_cartesian')(pose=pick_pose, speed=0.15)`,
      },
      {
        id: 'sam3_vision',
        label: 'sam3_vision',
        type: 'model',
        tone: 'skills',
        node: '/kinex/sam3_server',
        hz: 'CUDA GPU',
        frame: 'open-vocab segmentation + 3D mask lift',
        explodeOffset: [0.34, 0.24, -0.08],
        parentDev: 'env_floor',
        mappings: [
          { rosKind: 'service', op: 'predict', endpoint: '/sam3_vision/predict', rosType: 'custom_interfaces/srv/Json' },
          { rosKind: 'topic', dir: 'in', op: 'camera_stream', endpoint: '/overhead_cam/color/image_raw', rosType: 'sensor_msgs/msg/Image' },
        ],
        python: `res = await device('sam3_vision').service('predict')(
    camera='overhead_cam', text='blue block'
)`,
      },
      {
        id: 'wrist_rgbd',
        label: 'wrist_rgbd',
        type: 'rgbd',
        tone: 'devices',
        node: '/kinex/wrist_d405',
        hz: '60 Hz',
        frame: 'fr3_arm:flange → wrist_rgbd:optical',
        explodeOffset: [0.24, 0.14, 0.24],
        parentDev: 'fr3_arm',
        mappings: [
          { rosKind: 'topic', dir: 'out', op: 'depth', endpoint: '/wrist_rgbd/aligned_depth', rosType: 'sensor_msgs/msg/Image' },
          { rosKind: 'topic', dir: 'out', op: 'camera_info', endpoint: '/wrist_rgbd/camera_info', rosType: 'sensor_msgs/msg/CameraInfo' },
        ],
        python: `depth = await device('wrist_rgbd').topic('depth').next()`,
      },
      {
        id: 'force_gripper',
        label: 'force_gripper',
        type: 'gripper',
        tone: 'skills',
        node: '/kinex/franka_hand',
        hz: '100 Hz',
        frame: 'fr3_arm:flange → force_gripper:tcp',
        explodeOffset: [-0.08, -0.08, 0.36],
        parentDev: 'fr3_arm',
        mappings: [
          { rosKind: 'action', op: 'grasp', endpoint: '/force_gripper/grasp', rosType: 'control_msgs/action/GripperCommand' },
          { rosKind: 'topic', dir: 'out', op: 'wrench', endpoint: '/fr3_arm/wrist_wrench', rosType: 'geometry_msgs/msg/WrenchStamped' },
          { rosKind: 'service', op: 'stop', endpoint: '/force_gripper/stop', rosType: 'std_srvs/srv/Trigger' },
        ],
        python: `await device('force_gripper').action('grasp')(width=0.036, force=20.0)
wrench = await device('force_gripper').topic('wrench').next()`,
      },
    ],
  },
];
