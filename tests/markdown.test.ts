import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMarkdown } from '../src/lib/markdown.ts';

test('YAML metadata preserves dates, tags and the Markdown body', () => {
  const body = '正文\r\n---\r\n第二段';
  const input = ['---', 'date: 2025-11-16T00:00:00+08:00', 'tags: [Redis]', 'draft: false', '---', body].join('\r\n');
  assert.deepEqual(parseMarkdown(input), {
    metadata: { date: '2025-11-16', tags: ['Redis'], draft: false },
    content: body
  });
});

test('language-tagged blocks and separators inside a post remain plain Markdown', () => {
  for (const content of [
    '---javascript\n{title: "Example"}\n---\nBody',
    'Introduction\n---\ntitle: Example\n---\nBody'
  ]) {
    assert.deepEqual(parseMarkdown(content), { metadata: null, content });
  }
});

test('post dates keep their written day for quoted and unquoted timestamps', () => {
  const input = [
    '---',
    'date: 2024-9-1 00:00:00+08:00',
    'updated: "2024-12-31T23:30:00-05:00"',
    "lastmod: '2025-1-2 '",
    'title: 2025-1-2',
    '---',
    'Hello'
  ].join('\n');
  assert.deepEqual(parseMarkdown(input).metadata, {
    date: '2024-09-01',
    updated: '2024-12-31',
    lastmod: '2025-01-02',
    title: '2025-1-2'
  });
});

test('invalid front matter stops publication instead of exposing the raw header', () => {
  assert.throws(() => parseMarkdown('---\ndraft: true\nMissing delimiter'), /Missing closing/);
  assert.throws(() => parseMarkdown('---\ncategory:Java\ntags: [Java]\n---\nBody'));
  assert.throws(() => parseMarkdown('---\n- draft\n---\nBody'), /mapping/);
});
