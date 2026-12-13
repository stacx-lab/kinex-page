import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { archive, docGroups } from './config';

const docs = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/docs' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    group: z.enum(docGroups),
    order: z.number().int(),
    label: z.string().optional(),
    sources: z.array(z.string()).default([]),
  }),
});

// Frozen v1.0 docs. Keep this schema independent of the current one.
const docsV1_0 = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/docs-v1.0' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    group: z.enum(archive.groups),
    order: z.number().int(),
    label: z.string().optional(),
    sources: z.array(z.string()).default([]),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    summaryLead: z.string().optional(),
    summary: z.string().optional(),
    description: z.string(),
    date: z.coerce.date(),
    author: z.string().default('Kinex Team'),
    authorNote: z.string().optional(),
    authorPhoto: z.string().optional(),
    authorHref: z.string().optional(),
    tags: z.array(z.string()).default([]),
    readingTime: z.string().optional(),
    heroImage: z.string().optional(),
    heroAlt: z.string().optional(),
    ogImage: z.string().optional(),
    ogImageAlt: z.string().optional(),
    format: z.enum(['post', 'essay']).default('post'),
  }),
});

export const collections = { docs, docsV1_0, blog };
