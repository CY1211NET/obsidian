import type { Post } from './lib/posts';
export type { Post } from './lib/posts';

export interface TimelineEntry {
  id: string;
  date: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  type: 'learning' | 'project' | 'milestone' | 'article';
}

// Vite resolves each module to a published article or null, never raw Markdown.
const articles = Object.values(import.meta.glob<Post | null>(
  ['/post/**/*.md', '!/post/**/draft/**'],
  { query: '?blog-post', import: 'default', eager: true }
));

export const posts = articles
  .filter((post): post is Post => post !== null)
  .sort((a, b) => b.date.localeCompare(a.date));

export const timeline: TimelineEntry[] = [];
