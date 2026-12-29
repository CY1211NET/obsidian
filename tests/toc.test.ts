import assert from 'node:assert/strict';
import test from 'node:test';
import { buildToc } from '../src/lib/toc.ts';

const heading = (tagName: string, textContent: string) => ({ tagName, textContent, id: '' });

test('each TOC link targets its own heading, even with repeated or existing IDs', () => {
  const headings = [' 示例： ', '示例：-2', '示例：', '示例：', 'Root'].map(text => heading('H2', text));
  const toc = buildToc(headings, ['root']);
  assert.deepEqual(headings.map(h => h.id), ['示例：', '示例：-2', '示例：-3', '示例：-4', 'root-2']);
  assert.deepEqual(toc.map(item => item.id), headings.map(h => h.id));
  assert.deepEqual(buildToc(headings, ['root']), toc);
});

test('skipped heading levels and empty headings preserve the visible document outline', () => {
  const toc = buildToc([
    heading('H2', 'Git Basics'),
    heading('H4', '示例'),
    heading('H3', '总结'),
    heading('H1', '  '),
    heading('H1', '结论'),
    heading('H6', '示例')
  ]);
  assert.deepEqual(toc.map(item => item.id), ['git-basics', '结论']);
  assert.deepEqual(toc[0].children.map(item => item.id), ['示例', '总结']);
  assert.equal(toc[1].children[0].id, '示例-2');
});
