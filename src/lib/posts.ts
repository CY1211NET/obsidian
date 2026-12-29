import { parseMarkdown } from './markdown';

export interface Post {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  updated?: string;
  readingTime: number;
  category: string;
  tags: string[];
  author: string;
}

// Called by Vite before anything is sent to the browser. Paths are relative to post/.
export function publishedPost(path: string, source: string): Post | null {
  const parts = path.split('/');
  if (parts.some(part => part.startsWith('.') || /^draft$/i.test(part))) return null;

  const { metadata, content } = parseMarkdown(source);
  if (!content.trim()) return null;
  const draft = metadata?.draft;
  if (draft != null && draft !== false && draft !== 'false') return null;

  const tags = metadata?.tags ?? [];
  if (!Array.isArray(tags) || tags.some(tag => typeof tag !== 'string')) {
    throw new Error('tags must be a list of strings');
  }

  function field(key: string): string | undefined {
    const value = metadata?.[key];
    if (value == null || value === '') return undefined;
    if (typeof value !== 'string') throw new Error(key + ' must be a string');
    return value;
  }

  function date(key: string): string | undefined {
    const value = field(key);
    if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value)
      || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) {
      throw new Error(key + ' must be a valid calendar date');
    }
    return value;
  }

  const id = path.replace(/\.md$/, '').replace(/\//g, '-').toLowerCase();
  const wordCount = content.trim().split(/\s+/).length;
  return {
    id,
    title: field('title') ?? id.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' '),
    excerpt: field('excerpt') ?? content.replace(/[#*`]/g, '').trim().slice(0, 160) + '...',
    content,
    date: date('date') ?? '2024-01-01',
    updated: date('updated'),
    readingTime: Math.ceil(wordCount / 200),
    category: field('category') ?? (parts.length > 1 ? parts[0] : 'General'),
    tags,
    author: field('author') ?? 'Admin',
  };
}
