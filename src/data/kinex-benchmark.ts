// Results from the Kinex Benchmark (https://huggingface.co/spaces/stacx-lab/kinex-benchmark), read from
// the trace dataset's site index at the revision below. Every episode starts from a fresh workspace and
// model session and is judged by the benchmark's own success check. Cost is the mean API-equivalent USD
// per episode over succeeded and failed episodes alike. All runs use GPT-6.2 Astra. The homepage shows a
// subset of the benchmark's baselines.
export type Effort = 'medium' | 'high' | 'xhigh';
export interface Run { effort: Effort; passed: number; episodes: number; cost: number }
export interface Harness {
  id: string;
  name: string;
  /** The configuration the runs use, as the benchmark names it. */
  config: string;
  /** What the agent controls the robot with. */
  about: string;
  runs: Run[];
}
export interface BenchmarkEnvironment {
  id: string;
  name: string;
  tasks: number;
  /** Episodes per run: tasks times layouts or seeds. */
  episodes: number;
  robot: string;
  protocol: string;
  /** Log-scale cost axis, USD per episode. */
  cost: { min: number; max: number; ticks: number[] };
  baselines: Harness[];
  /** Kinex's own curves. Empty until they are published; the chart keeps a slot for them. */
  kinex: Harness[];
  /** Policies with no API cost, drawn as a band of success rates. */
  reference?: { label: string; source: string; policies: { name: string; success: number }[] };
}

export const benchmarkSource = {
  space: 'https://huggingface.co/spaces/stacx-lab/kinex-benchmark',
  dataset: 'https://huggingface.co/datasets/stacx-lab/kinex-traces',
  revision: 'b5c8213e352e91608b9bd41566ea7a880a9b1a53',
  model: 'GPT-6.2 Astra',
};

export const efforts: Effort[] = ['medium', 'high', 'xhigh'];

const run = (effort: Effort, passed: number, episodes: number, cost: number): Run => ({ effort, passed, episodes, cost });

export const robodojo: BenchmarkEnvironment = {
  id: 'robodojo',
  name: 'RoboDojo',
  tasks: 42,
  episodes: 84,
  robot: 'Dual ARX X5 · Isaac Sim',
  protocol: '42 bimanual tasks × 2 layouts, native instructions and step limits',
  cost: { min: 0.7, max: 9, ticks: [1, 2, 4, 8] },
  baselines: [
    { id: 'openrua', name: 'OpenRUA', config: 'RGB config', about: 'ROS 2 shell and motion tools, RGB cameras', runs: [run('medium', 44, 84, 1.589), run('xhigh', 63, 84, 2.719)] },
    { id: 'uni-robot-agent', name: 'uni-robot-agent', config: 'Clean tools', about: 'Step-capped move, hold and capture tools', runs: [run('medium', 60, 84, 5.078), run('xhigh', 62, 84, 5.307)] },
    { id: 'ora', name: 'ORA', config: 'Code mode', about: 'Python code mode with SAM 3, Contact-GraspNet and depth', runs: [run('medium', 37, 84, 1.169), run('high', 42, 84, 1.885), run('xhigh', 45, 84, 2.151)] },
    { id: 'k1', name: 'Robo-Harness K1', config: 'Perception-augmented tools', about: 'Single-step motion with depth, fitting and point tracking', runs: [run('medium', 36, 84, 7.064)] },
  ],
  kinex: [],
  reference: {
    label: 'End-to-end policies',
    source: 'RoboDojo leaderboard',
    policies: [
      { name: 'π0.5', success: 6.93 },
      { name: 'Xiaomi-Robotics-1', success: 13.93 },
      { name: 'VPP2', success: 32.26 },
      { name: 'WALL-OSS-1.0-lite', success: 34.97 },
    ],
  },
};

export const successRate = (r: Run) => (100 * r.passed) / r.episodes;
