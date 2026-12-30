import type { Post } from './posts';

export interface PostFilters {
  category: string | null;
  tags: string[];
  year: string | null;
  month: string | null;
  query: string;
}

export const emptyFilters: PostFilters = { category: null, tags: [], year: null, month: null, query: '' };

export function matchesSearch(post: Post, lowerQuery: string) {
  return post.title.toLowerCase().includes(lowerQuery) ||
    post.category.toLowerCase().includes(lowerQuery) ||
    post.tags.some(tag => tag.toLowerCase().includes(lowerQuery)) ||
    post.content.toLowerCase().includes(lowerQuery);
}

export function filterPosts(posts: Post[], filters: PostFilters) {
  const { category, tags, year, month } = filters;
  const query = filters.query.trim().toLowerCase();
  return posts.filter(post =>
    (!category || post.category === category) &&
    (!year || post.date.startsWith(year)) &&
    (!month || post.date.slice(5, 7) === month) &&
    tags.every(tag => post.tags.includes(tag)) &&
    (!query || matchesSearch(post, query))
  );
}
