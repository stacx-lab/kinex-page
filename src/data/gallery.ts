export type GalleryHighlight = {
  title: string;
  text: string;
  moments?: { start: number; end: number }[];
};

type GalleryVideo = {
  id: string;
  title: string;
  description: string;
  highlights?: GalleryHighlight[];
  duration: string;
  robot: string;
  embodiment: string;
  model: string;
  effort: string;
  environment: string;
};

// Highlight times are seconds in the delivered video, from gallery/<id>/<id>.provenance.json.
// Cube: entries 108–170, 170–178, 378–440. Go2: the source 306–311 broom
// disturbance through entry 278 is robustness; entries 366–402 show the return
// for remaining litter (spatial memory); the rest is locomotion/manipulation.
// Red cup: entries 260–326, 413–428. xArm: cards 20–24 & 28–38 (sorting by
// blue-color rule), cards 10–12, 17–19 & 25–27 (wrist-depth grasp rotation and
// slipped-cube recovery).
export const galleryVideos: GalleryVideo[] = [
  {
    id: 'abc-yam-cube',
    title: 'Solving a pocket cube',
    description: 'Active sensing, solution reasoning, and precision control with collision avoidance.',
    highlights: [
      { moments: [{ start: 5.90, end: 12.21 }], title: 'Active sensing', text: 'Moves wrist cameras to inspect all six faces of the cube.' },
      { moments: [{ start: 12.21, end: 13.99 }], title: 'Solution reasoning', text: 'Reconstructs the cube state and works out a solving sequence.' },
      { moments: [{ start: 56.22, end: 68.06 }], title: 'Precision & collision avoidance', text: 'Coordinates turns and handoffs without arm or camera collision.' },
    ],
    duration: '01:15',
    robot: 'YAM ABC Box',
    embodiment: 'Dual arm',
    model: 'GPT-6-Astra',
    effort: 'medium',
    environment: 'Real world',
  },
  {
    id: 'teleavatar-tube-transfer',
    title: 'Transferring a test tube',
    description: 'Coordinates the mobile base, lift, and arms to transfer a tube between racks, using wrist-camera views to recover from guide-rim contact.',
    highlights: [
      { moments: [{ start: 22.39, end: 31.99 }], title: 'Mobile manipulation', text: 'Drives base, lift, and arm to the target rack (operator clears tether).' },
      { moments: [{ start: 31.99, end: 35.14 }, { start: 61.67, end: 64.44 }], title: 'Active sensing', text: 'Aims the left wrist camera at rack guides during tube insertion.' },
      { moments: [{ start: 42.50, end: 53.96 }], title: 'Precision & recovery', text: 'Detects rim contact, retracts, realigns, and retries slowly.' },
    ],
    duration: '01:15',
    robot: 'Dexteleop TeleAvatar',
    embodiment: 'Wheeled dual-arm mobile manipulator',
    model: 'GPT-6-Astra',
    effort: 'high',
    environment: 'Real world',
  },
  {
    id: 'go2-trash-clean',
    title: 'Collecting litter',
    description: 'Coordinates locomotion and manipulation, adapts its grasp after a human moves the litter, and returns to previously observed litter locations.',
    highlights: [
      { moments: [{ start: 12.81, end: 38.03 }], title: 'Robustness & adaptiveness', text: 'Detects a missed grasp after a sweep, re-observes, and regrasps.' },
      { moments: [{ start: 0, end: 12.81 }, { start: 38.03, end: 50.24 }, { start: 59.48, end: 89 }], title: 'Locomotion & manipulation', text: 'Coordinates the Go2 base and D1 arm to pick up and bin litter.' },
      { moments: [{ start: 50.24, end: 59.48 }], title: 'Spatial memory', text: 'After the first drop, returns to the remembered spot for more.' },
    ],
    duration: '01:29',
    robot: 'Unitree Go2 + D1',
    embodiment: 'Legged mobile manipulator',
    model: 'GPT-6-Astra',
    effort: 'medium',
    environment: 'Real world',
  },
  {
    id: 'real-hang-mug',
    title: 'Hanging a red cup',
    description: 'Recovers from a failed hang and actively moves the right-arm camera to verify the cup is supported by the peg.',
    highlights: [
      { moments: [{ start: 20.47, end: 31.73 }], title: 'Error recovery', text: 'Recovers the cup after a missed attempt and replans the hang.' },
      { moments: [{ start: 40.16, end: 47.91 }], title: 'Active sensing', text: 'Moves the right-arm camera to verify the cup hangs on the peg.' },
    ],
    duration: '01:00',
    robot: 'YAM ABC Box',
    embodiment: 'Dual arm',
    model: 'GPT-6-Astra',
    effort: 'high',
    environment: 'Real world',
  },
  {
    id: 'xarm-sort',
    title: 'Picking blue objects',
    description: 'Applies an open vocabulary color rule to varied objects and replans grasps after misses and slips.',
    highlights: [
      { moments: [{ start: 29.16, end: 34.65 }, { start: 41.77, end: 60 }, { start: 14.96, end: 17.49 }], title: 'Open vocabulary generalization', text: 'Sorts varied objects by rule: any blue goes left, others right.' },
      { moments: [{ start: 9.60, end: 14.96 }, { start: 27.31, end: 29.16 }, { start: 34.65, end: 41.77 }], title: 'Error recovery + grasp planning', text: 'Rotates a missed grasp via wrist depth; regrasps a slipped cube.' },
    ],
    duration: '01:00',
    robot: 'xArm 7',
    embodiment: 'Single arm',
    model: 'GPT-6-Astra',
    effort: 'medium',
    environment: 'Real world',
  },
];
