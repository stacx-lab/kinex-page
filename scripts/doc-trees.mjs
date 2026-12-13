// Documentation routes shared by the sitemap filter and the link checker.
import { existsSync, readdirSync } from 'node:fs';

export const ARCHIVE = '/docs/v1.0/';
const slugs = (dir) => {
  const u = new URL(`../src/content/${dir}/`, import.meta.url);
  if (!existsSync(u)) return [];
  return readdirSync(u)
    .filter((name) => /\.mdx?$/.test(name))
    .map((name) => name.replace(/\.mdx?$/, ''));
};

export const currentSlugs = slugs('docs');
export const archivedSlugs = slugs('docs-v1.0');
export const blogSlugs = slugs('blog');
export const removedSlugs = archivedSlugs.filter((s) => s !== 'index' && !currentSlugs.includes(s));
// Current-docs slugs that were renamed; each keeps a redirect stub in src/pages/docs/.
export const renamedSlugs = ['design-principles', 'control-graph', 'graph', 'execution', 'skills'];
export const route = (base, slug) => (slug === 'index' ? base : `${base}${slug}/`);
