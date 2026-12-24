import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const recipes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/recipes' }),
  schema: z.object({
    pie: z.string(), // the pie's id in src/data/pies.json
    draft: z.boolean().default(false), // drafts show in "npm run dev" only
    bake: z.string(),
    serves: z.string().optional(),
    ingredients: z.array(z.object({ item: z.string(), amount: z.string() })),
    steps: z.array(z.object({ title: z.string(), text: z.string() })),
    credit: z.object({ text: z.string(), url: z.url() }).optional(),
  }),
});

export const collections = { recipes };
