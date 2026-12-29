import { CORE_SCHEMA, load, timestampTag } from 'js-yaml';

const postSchema = CORE_SCHEMA.withTags(timestampTag);

export interface PostMetadata {
  title: string;
  date: string;
  updated?: string;
  category: string;
  tags: string[];
  draft: boolean;
  author: string;
  [key: string]: any;
}

export const parseMarkdown = (content: string) => {
  if (typeof content !== 'string') {
    console.error('Expected string for markdown content, but received:', typeof content, content);
    return {
      metadata: null,
      content: ''
    };
  }
  
  if (!content.trim()) {
    return {
      metadata: null,
      content: ''
    };
  }

  // Only accept a YAML block at the start of a post. Never evaluate language-tagged blocks.
  const header = /^\uFEFF?---[ \t]*\r?\n((?:[^\n]*\n)*?)---[ \t]*(?:\r?\n|$)/.exec(content);
  if (!header) {
    return { metadata: null, content };
  }

  try {
    const data = load(header[1], { schema: postSchema });
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { metadata: null, content: content.slice(header[0].length) };
    }
    const metadata = Object.fromEntries(Object.entries(data).map(([key, value]) => [
      key,
      value instanceof Date ? value.toISOString().slice(0, 10) : value
    ]));
    return {
      metadata: metadata as PostMetadata,
      content: content.slice(header[0].length)
    };
  } catch (e) {
    console.error('Error parsing frontmatter:', e);
    return {
      metadata: null,
      content: content
    };
  }
};
