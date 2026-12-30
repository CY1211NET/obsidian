import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyFilters, filterPosts } from '../src/lib/postFilters.ts';
import type { Post } from '../src/lib/posts.ts';

const first: Post = {
  id: 'first', date: '2026-08-08', title: 'Ansible [ops]', category: 'Linux',
  tags: ['#Linux', '运维'], content: 'Docker', author: '', excerpt: '', readingTime: 2,
};
const other = { ...first, id: 'second', date: '2025-08-08', category: '个人学习', tags: ['#Linux'] };
const items = [first, other];

test('mobile and desktop filters intersect year, month, category, tags and search', () => {
  const selection = { year: '2026', month: '08', category: 'Linux', tags: ['#Linux', '运维'], query: 'docker' };
  assert.deepEqual(filterPosts(items, selection), [first]);
  assert.deepEqual(filterPosts(items, { ...selection, month: '07' }), []);
  assert.deepEqual(filterPosts(items, { ...selection, category: '个人学习' }), []);
  assert.deepEqual(filterPosts(items, { ...emptyFilters, year: '2025' }), [other]);
  assert.deepEqual(filterPosts(items, { ...emptyFilters, tags: selection.tags }), [first]);
  assert.deepEqual(filterPosts(items, emptyFilters), items);
});

test('search trims whitespace and treats punctuation literally in titles, categories, tags and body', () => {
  const find = (query: string) => filterPosts(items, { ...emptyFilters, query });
  assert.deepEqual(find('  [OPS] '), items);
  assert.deepEqual(find('.*'), []);
  assert.deepEqual(find('个人'), [other]);
  assert.deepEqual(find('运维'), [first]);
  assert.deepEqual(find('  docker '), items);
  assert.deepEqual(find('   '), items);
});
