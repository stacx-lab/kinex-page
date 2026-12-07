// Single edit point for site-wide facts. Bump `version` on each release.
export const site = {
  name: 'kinex',
  version: '1.1.4',
  // The Kinex commit the docs describe (main at the last docs update).
  sourceRef: 'bff2cb868d0f90126b1c3e1e7b7b347b5c21fd63',
  tagline: 'A robotics harness for coding agents',
  description:
    'Kinex is an open-source robotics harness for coding agents. Robots, simulators and models become ROS 2 devices; the agent controls them by writing and running Python programs, guided by skills.',
  repo: 'https://github.com/stacx-lab/kinex',
  sim: 'https://github.com/stacx-lab/kinex-sim',
  plugins: 'https://github.com/stacx-lab/kinex-plugins',
  benchmark: 'https://huggingface.co/spaces/stacx-lab/kinex-benchmark',
  // The technical report. Empty until it is published; the nav's Report link stays inert until then.
  report: '',
  install: 'curl -fsSL https://raw.githubusercontent.com/stacx-lab/kinex/main/install.sh | bash',
};

export const nav = [
  { label: 'Docs', href: '/docs/' },
];

// Sidebar group order. Every doc's `group` frontmatter must be one of these.
export const docGroups = ['Get started', 'Concepts', 'Guides', 'Reference'] as const;

// Frozen documentation for an earlier release, served under `base`. Never edit
// its pages; map a removed or renamed v1.0 slug to its current slug (and #section) in `moved`.
export const archive = {
  version: '1.0.0',
  base: '/docs/v1.0/',
  groups: ['Get started', 'Concepts', 'Guides', 'Reference'] as const,
  moved: { runtime: 'architecture#execution-layer', 'tools-and-skills': 'architecture#execution-layer', devices: 'architecture#device-layer', ros2: 'real-robots', 'custom-tools': 'programs', vision: 'models', vla: 'models' } as Record<string, string>,
};
