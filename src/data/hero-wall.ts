// The homepage hero wall: what one agent works with, across simulators and real robots. Camera
// frames are public/media/hero/<id>-<n>.webp (sources in its provenance.json); frame tiles with more
// than one frame step through them in session order. Configuration cards are each robot's devices:
// for simulators, kinex-sim's simulator.toml [devices] and catalog rig (one card per robot
// configuration it ships); for real robots, the gallery workspaces' devices.yaml
// (gallery/sessions/workspaces).

export type Env = 'sim' | 'real';
export type DeviceType = 'joint' | 'gripper' | 'locomotion' | 'rgb' | 'rgbd' | 'other';

export type FrameTile = {
  kind: 'frame';
  id: string;
  frames: number;
  env: Env;
  /** The simulator, or the real robot. */
  name: string;
  /** A camera device, or the robot in that simulator. */
  meta: string;
};

export type ConfigTile = {
  kind: 'config';
  id: string;
  env: Env;
  /** The simulator it runs in; real robots have none. */
  sim?: string;
  /** The robot. */
  name: string;
  /** Its build, in a few words. */
  form: string;
  devices: [id: string, type: DeviceType][];
};

export type WallTile = FrameTile | ConfigTile;

const frame = (id: string, frames: number, env: Env, name: string, meta: string): FrameTile =>
  ({ kind: 'frame', id, frames, env, name, meta });
const config = (id: string, env: Env, sim: string | undefined, name: string, form: string,
  devices: ConfigTile['devices']): ConfigTile => ({ kind: 'config', id, env, sim, name, form, devices });

// The device sets most rigs share.
const twoArms = (end: 'gripper' | 'hand'): ConfigTile['devices'] => [
  ['left_arm', 'joint'], ['right_arm', 'joint'],
  [`left_${end}`, end === 'gripper' ? 'gripper' : 'joint'], [`right_${end}`, end === 'gripper' ? 'gripper' : 'joint']];
const threeCameras = (type: 'rgb' | 'rgbd', names = ['head_camera', 'left_camera', 'right_camera']): ConfigTile['devices'] =>
  names.map((name) => [name, type]);

const tiles: WallTile[] = [
  // Simulation
  frame('abc-top', 4, 'sim', 'ABC', 'camera_top'),
  frame('abc-right', 1, 'sim', 'ABC', 'camera_right'),
  frame('abc-left', 2, 'sim', 'ABC', 'camera_left'),
  frame('abc-calib', 3, 'sim', 'ABC', 'calibration'),
  frame('dojo-xylo', 5, 'sim', 'RoboDojo', 'ARX X5 ×2'),
  frame('dojo-bottle', 4, 'sim', 'RoboDojo', 'head_camera'),
  frame('dojo-nuts', 3, 'sim', 'RoboDojo', 'head_camera'),
  frame('dojo-nuts-wrist', 3, 'sim', 'RoboDojo', 'right_camera'),
  frame('dojo-coin', 2, 'sim', 'RoboDojo', 'ARX X5 ×2'),
  frame('casa-microwave', 2, 'sim', 'RoboCasa', 'Panda · mobile base'),
  frame('casa-bowl', 2, 'sim', 'RoboCasa', 'Panda · mobile base'),
  frame('casa-basket', 2, 'sim', 'RoboCasa', 'Panda · mobile base'),
  frame('abb', 3, 'sim', 'RobotStudio', 'ABB IRB 1200'),
  // Real world
  frame('yam-cube', 3, 'real', 'YAM ABC Box', 'dual arm'),
  frame('yam-cup', 3, 'real', 'YAM ABC Box', 'dual arm'),
  frame('yam-bowls', 3, 'real', 'YAM ABC Box', 'dual arm'),
  frame('xarm', 3, 'real', 'xArm 7', 'single arm'),
  frame('teleavatar', 2, 'real', 'TeleAvatar', 'wheeled · dual arm'),
  frame('teleavatar-arm', 2, 'real', 'TeleAvatar', 'wheeled · dual arm'),
  frame('go2', 4, 'real', 'Go2 + D1', 'legged · arm'),

  // Robot configurations in simulation: every catalog rig in kinex-sim, one card per robot.
  config('cfg-abc', 'sim', 'ABC', 'YAM ×2', 'dual arm',
    [...twoArms('gripper'), ...threeCameras('rgbd', ['camera_top', 'camera_left', 'camera_right'])]),
  config('cfg-libero', 'sim', 'LIBERO', 'Franka Panda', 'single arm',
    [['arm', 'joint'], ['gripper', 'gripper'], ['camera_agentview', 'rgb'], ['camera_wrist', 'rgb']]),
  config('cfg-robotwin', 'sim', 'RoboTwin', 'ALOHA AgileX', 'dual arm', [...twoArms('gripper'), ...threeCameras('rgbd')]),
  config('cfg-robodojo', 'sim', 'RoboDojo', 'ARX X5 ×2', 'dual arm', [...twoArms('gripper'), ...threeCameras('rgb')]),
  config('cfg-robocasa', 'sim', 'RoboCasa', 'Panda + Omron', 'mobile · torso · arm',
    [['base', 'locomotion'], ['torso', 'joint'], ['arm', 'joint'], ['gripper', 'gripper'],
      ...threeCameras('rgbd', ['camera_left', 'camera_right', 'camera_wrist'])]),
  config('cfg-behavior', 'sim', 'BEHAVIOR', 'Galaxea R1 Pro', 'wheeled · torso · dual arm',
    [['base', 'locomotion'], ['torso', 'joint'], ...twoArms('gripper'), ...threeCameras('rgbd')]),
  config('cfg-handson', 'sim', 'HandsOn', 'ROKAE AR5 ×2 + Wuji', 'dual arm · hands', [...twoArms('hand'), ...threeCameras('rgb')]),
  config('cfg-bidex-fr3', 'sim', 'BiDex-100', 'FR3v2 ×2 + Sharpa', 'dual arm · hands', [...twoArms('hand'), ...threeCameras('rgbd')]),
  config('cfg-bidex-astribot', 'sim', 'BiDex-100', 'Astribot S1 + Sharpa', 'dual arm · hands',
    [...twoArms('hand'), ...threeCameras('rgbd')]),

  // Robot configurations in the real world: the gallery's workspaces.
  config('cfg-go2', 'real', undefined, 'Unitree Go2 + D1', 'legged · arm',
    [['base', 'locomotion'], ['arm', 'joint'], ['gripper', 'gripper'], ['d435', 'rgbd'], ['d405', 'rgbd']]),
  config('cfg-teleavatar', 'real', undefined, 'TeleAvatar', 'wheeled · dual arm',
    [['base', 'locomotion'], ['lift_velocity', 'other'], ['left_arm', 'joint'], ['right_arm', 'joint'],
      ['right_gripper', 'gripper'], ['head_stereo', 'rgb'], ['left_wrist_stereo', 'rgb'], ['right_wrist_stereo', 'rgb']]),
  config('cfg-yam', 'real', undefined, 'YAM ABC Box', 'dual arm',
    [['arm_1', 'joint'], ['arm_2', 'joint'], ['gripper_1', 'gripper'], ['gripper_2', 'gripper'],
      ['camera_261122276271', 'rgbd'], ['camera_261922276652', 'rgbd'], ['camera_261122276272', 'rgbd']]),
  config('cfg-xarm', 'real', undefined, 'xArm 7', 'single arm',
    [['xarm', 'joint'], ['gripper', 'gripper'], ['third_person_camera', 'rgbd'], ['wrist_camera', 'rgbd']]),
];

const byId = new Map(tiles.map((tile) => [tile.id, tile]));
const pick = (ids: string[]) => ids.map((id) => {
  const tile = byId.get(id);
  if (!tile) throw new Error(`hero wall: no tile ${id}`);
  return tile;
});

/** Two halves of the tiles, each with simulators, real robots and robot configurations. Alternate
 *  rows draw from alternate halves, so neighbouring rows never show the same tile. */
const halves = [
  {
    frames: pick(['dojo-xylo', 'go2', 'abc-top', 'yam-cube', 'casa-microwave', 'teleavatar', 'dojo-nuts-wrist', 'xarm',
      'abc-calib', 'casa-basket']),
    configs: pick(['cfg-behavior', 'cfg-go2', 'cfg-libero', 'cfg-handson', 'cfg-yam', 'cfg-robotwin', 'cfg-bidex-astribot']),
  },
  {
    frames: pick(['abb', 'yam-cup', 'dojo-bottle', 'teleavatar-arm', 'abc-right', 'casa-bowl', 'dojo-coin', 'yam-bowls',
      'abc-left', 'dojo-nuts']),
    configs: pick(['cfg-abc', 'cfg-teleavatar', 'cfg-robocasa', 'cfg-bidex-fr3', 'cfg-xarm', 'cfg-robodojo']),
  },
];
if (new Set(halves.flatMap((half) => [...half.frames, ...half.configs])).size !== tiles.length) {
  throw new Error('hero wall: every tile appears in exactly one half');
}

/** Frame (F) and configuration (C) slots along a row: never two cards side by side. */
const PATTERN = 'FCFFCFCFFCFC';
/** Per row, top to bottom: where it starts in its half's frames and cards, and the step it walks them
 *  by. Steps share no factor with the list's length, so a row never repeats a tile; every card shows
 *  at least twice, and in the top four rows (all that phones show). */
const WALKS = [[0, 1, 0, 1], [0, 1, 0, 1], [4, 3, 5, 2], [4, 3, 2, 5], [7, 7, 3, 3], [7, 7, 3, 1]];
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const walk = <T>(list: T[], start: number, step: number, count: number) => {
  if (count > list.length || gcd(step, list.length) !== 1) throw new Error('hero wall: a row would repeat a tile');
  return Array.from({ length: count }, (_, j) => list[(start + step * j) % list.length]);
};

/** The hero wall's rows, top to bottom; each shifts the pattern by one so cards do not line up. */
export const rows: WallTile[][] = WALKS.map(([fStart, fStep, cStart, cStep], r) => {
  const { frames, configs } = halves[r % 2];
  const pattern = PATTERN.slice(r) + PATTERN.slice(0, r);
  const f = walk(frames, fStart, fStep, [...pattern].filter((slot) => slot === 'F').length);
  const c = walk(configs, cStart, cStep, [...pattern].filter((slot) => slot === 'C').length);
  return [...pattern].map((slot) => (slot === 'F' ? f.shift()! : c.shift()!));
});
