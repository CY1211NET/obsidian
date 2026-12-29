import assert from 'node:assert/strict';
import test from 'node:test';
import { publishedPost } from '../src/lib/posts.ts';

test('drafts, trash and blank articles never produce a client post', () => {
  for (const path of ['draft/notes.md', 'linux/draft/post.md', '.trash/post.md', 'Folder/.md']) {
    assert.equal(publishedPost(path, 'Unpublished'), null);
  }
  for (const input of [
    '  \n',
    '---\ntitle: Empty\n---\n  ',
    '---\ndraft: true\n---\nUnpublished',
    '---\ndraft: "true"\n---\nUnpublished'
  ]) {
    assert.equal(publishedPost('linux/post.md', input), null);
  }
});

test('published posts have a stable route, calendar date, numeric minutes and body only', () => {
  const body = 'word '.repeat(201);
  const article = publishedPost('linux/UbuntuMysql.md', [
    '---', 'title: Ubuntu', 'date: 2024-9-1 00:00:00+08:00', 'draft: false',
    'tags: [SQL]', 'privateNote: not for display', '---', body
  ].join('\n'));
  assert.ok(article);
  assert.equal(article.id, 'linux-ubuntumysql');
  assert.equal(article.date, '2024-09-01');
  assert.equal(article.content, body);
  assert.deepEqual(article.tags, ['SQL']);
  assert.equal(article.readingTime, 2);
  assert.doesNotMatch(JSON.stringify(article), /privateNote|not for display/);
});

test('malformed metadata fails the build instead of breaking rendering or filtering', () => {
  for (const field of ['tags: Redis', 'tags: [0]', 'title: [Example]', 'date: 2024-02-30']) {
    assert.throws(() => publishedPost('post.md', '---\n' + field + '\n---\nBody'));
  }
});
