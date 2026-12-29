import assert from 'node:assert/strict';
import test from 'node:test';
import { splitSearchText } from '../src/lib/search.ts';

test('highlight search syntax as literal text', () => {
  for (const query of ['(', '[', 'C++', '.', '*', '\\', '$', 'a|b', 'x{2}', '(?:.*)']) {
    assert.deepEqual(splitSearchText(`A${query}B`, query), ['A', query, 'B']);
  }
});

test('highlight all matches without changing capitalization or losing adjacent results', () => {
  assert.deepEqual(splitSearchText('RedisREDIS', 'redis'), ['', 'Redis', '', 'REDIS', '']);
  assert.deepEqual(splitSearchText('Redis', ''), ['Redis']);
  assert.deepEqual(splitSearchText('Redis', 'Go'), ['Redis']);
});
