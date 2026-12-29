import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMarkdown } from '../src/lib/markdown.ts';

test('YAML metadata preserves dates, tags and the Markdown body', () => {
  const body = '正文\r\n---\r\n第二段';
  const input = ['---', 'date: 2025-11-16T00:00:00+08:00', 'tags: [Redis]', 'draft: false', '---', body].join('\r\n');
  assert.deepEqual(parseMarkdown(input), {
    metadata: { date: '2025-11-15', tags: ['Redis'], draft: false },
    content: body
  });
});

test('language-tagged blocks and separators inside a post remain plain Markdown', () => {
  for (const content of [
    '---javascript\n{title: "Example"}\n---\nBody',
    'Introduction\n---\ntitle: Example\n---\nBody',
    '---\ntitle: No closing delimiter\nBody'
  ]) {
    assert.deepEqual(parseMarkdown(content), { metadata: null, content });
  }
});
