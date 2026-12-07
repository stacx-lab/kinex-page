// One cycle for each robot setup in the device diagram (times in seconds). The drawing
// (rig/Scene and rig/Arm), the flow packets and the highlighted devices all read these, so
// images reach the agent before the program goes out, the program arrives as the robot
// starts to move, and results return once the grasp closes.
export type RigKind = 'single' | 'dual' | 'hands' | 'mobile-arm' | 'legged';
export type Span = [number, number];
export type Flow = 'observe' | 'compute' | 'move' | 'grasp' | 'feedback';
export interface RigTimeline {
  dur: number;
  /** Packet travel: images up to the agent, the program out to the robot, results back. */
  observe: Span; command: Span; results: Span;
  /** Each arm reaches over `reach`, its gripper closes as the reach ends, and it returns over `ret`. */
  arms: { reach: Span; ret: Span }[];
  /** A base or legs that drive out to the target and back. */
  drive?: { out: Span; back: Span };
  /** What the agent is doing, and which devices are lit, in each span; '*' lights every device. */
  phases: [number, number, Flow, string[] | '*'][];
}

const bimanual = (cameras: string[], tools: [string, string]): RigTimeline => ({
  dur: 7, observe: [0.1, 1], command: [1.3, 1.8], results: [4, 5],
  arms: [{ reach: [1.8, 3.4], ret: [4.6, 6.2] }, { reach: [1.9, 3.5], ret: [4.7, 6.3] }],
  phases: [
    [0.1, 1, 'observe', cameras],
    [1, 1.8, 'compute', []],
    [1.8, 3.4, 'move', ['left-arm', 'right-arm']],
    [3.4, 3.9, 'grasp', tools],
    [4, 5, 'feedback', '*'],
  ],
});

export const rigTimelines: Record<RigKind, RigTimeline> = {
  single: {
    dur: 6, observe: [0.1, 1], command: [1.3, 1.8], results: [3.8, 4.8],
    arms: [{ reach: [1.8, 3.4], ret: [4.4, 5.8] }],
    phases: [
      [0.1, 1, 'observe', ['top-camera', 'left-camera', 'right-camera', 'wrist-camera']],
      [1, 1.8, 'compute', []],
      [1.8, 3.3, 'move', ['arm']],
      [3.3, 3.8, 'grasp', ['gripper']],
      [3.8, 4.8, 'feedback', '*'],
    ],
  },
  dual: bimanual(['head-camera', 'side-camera', 'left-wrist', 'right-wrist'], ['left-gripper', 'right-gripper']),
  hands: bimanual(['head-camera', 'side-camera'], ['left-hand', 'right-hand']),
  'mobile-arm': {
    dur: 10, observe: [0.1, 1], command: [1.3, 1.8], results: [6, 7],
    drive: { out: [1.8, 4], back: [8, 9.8] },
    arms: [{ reach: [4.1, 5.6], ret: [6.8, 7.9] }],
    phases: [
      [0.1, 1, 'observe', ['scene-camera', 'base-camera', 'wrist-camera']],
      [1, 1.8, 'compute', []],
      [1.8, 4, 'move', ['base']],
      [4, 5.5, 'move', ['arm']],
      [5.5, 6, 'grasp', ['gripper']],
      [6, 7, 'feedback', '*'],
    ],
  },
  legged: {
    dur: 10, observe: [0.1, 1], command: [1.3, 1.8], results: [6.1, 7.1],
    drive: { out: [1.8, 4.2], back: [8, 9.8] },
    arms: [{ reach: [4.3, 5.7], ret: [6.9, 7.9] }],
    phases: [
      [0.1, 1, 'observe', ['front-camera']],
      [1, 1.8, 'compute', []],
      [1.8, 4.2, 'move', ['base']],
      [4.2, 5.6, 'move', ['arm']],
      [5.6, 6.1, 'grasp', ['gripper']],
      [6.1, 7.1, 'feedback', '*'],
    ],
  },
};

/** keyTimes for a value that holds, changes over `a`, holds, changes back over `b`, then holds. */
export const there = (dur: number, a: Span, b: Span) => [0, a[0], a[1], b[0], b[1], dur].map(t => +(t / dur).toFixed(4)).join(';');
export const easeThere = '0 0 1 1;.4 0 .2 1;0 0 1 1;.4 0 .2 1;0 0 1 1';
