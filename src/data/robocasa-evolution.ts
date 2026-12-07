// Code-as-Skill on RoboCasa, as the Kinex report presents it: ten practice-and-distill waves with
// Claude Opus 5.5 on the pretrain split grew one shared library; each frozen version (L0 is the empty
// library) was then loaded into a fresh GPT-6.2 Astra agent at extra-high effort on all 50 target
// tasks with two unseen seeds (100 episodes). Success and cost come from the Kinex Benchmark's trace
// dataset (setups basic and v1-v10 at revision 0e59893, unchanged since b5c8213); library size, turns and library calls per
// episode from the report's figure data. The final size, 1,786 + 601 lines, matches kinex-sim's RoboCasa
// v10 configuration (lib/kitchen.py and skills/).
export interface LibraryVersion {
  /** Library version number; 0 is the empty library. */
  v: number;
  passed: number;
  episodes: number;
  /** Mean API-equivalent USD per episode. */
  cost: number;
  /** Lines of Python tool code. */
  toolLines: number;
  /** Lines of Markdown skill text. */
  skillLines: number;
  turns: number;
  libraryCalls: number;
}

export const versions: LibraryVersion[] = [
  { v: 0, passed: 41, episodes: 100, cost: 1.177, toolLines: 0, skillLines: 0, turns: 59.36, libraryCalls: 0 },
  { v: 1, passed: 50, episodes: 100, cost: 1.297, toolLines: 1007, skillLines: 318, turns: 51.84, libraryCalls: 88.38 },
  { v: 2, passed: 60, episodes: 100, cost: 1.196, toolLines: 1392, skillLines: 419, turns: 46.91, libraryCalls: 82.37 },
  { v: 3, passed: 75, episodes: 100, cost: 1.12, toolLines: 1483, skillLines: 405, turns: 41.41, libraryCalls: 72.84 },
  { v: 4, passed: 76, episodes: 100, cost: 1.053, toolLines: 1642, skillLines: 482, turns: 40.26, libraryCalls: 75.41 },
  { v: 6, passed: 72, episodes: 100, cost: 1.176, toolLines: 1751, skillLines: 579, turns: 39.18, libraryCalls: 76.56 },
  { v: 8, passed: 81, episodes: 100, cost: 1.324, toolLines: 1780, skillLines: 599, turns: 42.28, libraryCalls: 81.57 },
  { v: 10, passed: 82, episodes: 100, cost: 1.292, toolLines: 1786, skillLines: 601, turns: 41.34, libraryCalls: 78.05 },
];

/** How the libraries were made and evaluated. */
export const evolutionSetup = { waves: 10, evolvedWith: 'Claude Opus 5.5', evaluatedWith: 'GPT-6.2 Astra' };

