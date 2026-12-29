import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchPlaylist, findRefreshedSong, neteaseUrl, type Song } from '../src/lib/netease.ts';

const song: Song = { title: 'Test', author: 'Artist', url: '', pic: '', lrc: '' };

test('playlist requests omit credentials and bypass the cache; normalize both metadata formats', async t => {
  const link = '?server=netease&type=url&id=234&auth=example';
  const fetch = t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://api.i-meto.com/meting/api?server=netease&type=playlist&id=123');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.cache, 'no-store');
    return Response.json([
      null,
      { title: ' Test ', author: 'Artist', url: link, pic: '//img.example/1', lrc: '/lyrics/1' },
      { name: 'Test', artist: 'Artist', id: 345, pic: 'img.example/2', lrc: 'http://lyrics.example/2' },
      { ...song, url: 'javascript:bad', pic: 'data:text/plain,invalid', lrc: 'https://user@host.example/a' },
    ]);
  });
  const songs = await fetchPlaylist('123', new AbortController().signal);
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(songs, [
    { ...song, id: '234', url: 'https://api.i-meto.com/meting/api' + link, pic: 'https://img.example/1', lrc: 'https://api.i-meto.com/lyrics/1' },
    { ...song, id: '345', pic: 'https://img.example/2', lrc: 'https://lyrics.example/2' },
    song,
  ]);
});

test('invalid IDs, failed requests, empty lists and malformed data are rejected', async t => {
  const responses = [
    new Response(null, { status: 503 }),
    new Response('<html>'),
    Response.json({ error: 'unavailable' }),
    Response.json([]),
    Response.json([null, {}, { title: 42 }])
  ];
  const fetch = t.mock.method(globalThis, 'fetch', async () => responses.shift());
  const load = (id = '123') => fetchPlaylist(id, new AbortController().signal);
  await assert.rejects(load('123&hack=1'), /Invalid NetEase/);
  assert.equal(fetch.mock.callCount(), 0);
  await assert.rejects(load(), /503/);
  await assert.rejects(load(), SyntaxError);
  await assert.rejects(load(), /Invalid playlist/);
  await assert.rejects(load(), /Empty playlist/);
  await assert.rejects(load(), /No valid songs/);
});

test('caller cancellation and request timeouts abort the underlying fetch', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const fetch = t.mock.method(globalThis, 'fetch', (_: string, init: RequestInit) =>
    new Promise((_, reject) => {
      const signal = init.signal!;
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    })
  );
  const caller = new AbortController();
  const pending = fetchPlaylist('123', caller.signal);
  caller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  await assert.rejects(fetchPlaylist('123', caller.signal), { name: 'AbortError' });
  const stalled = fetchPlaylist('123', new AbortController().signal);
  t.mock.timers.tick(10_000);
  await assert.rejects(stalled, { name: 'TimeoutError' });
  assert.equal(fetch.mock.callCount(), 2);
});

test('refresh keeps the same song across reordered lists and never guesses on conflicts', () => {
  const first = { ...song, id: '456' };
  const second = { ...song, id: '789', title: 'Updated' };
  const old = { ...song, url: '?type=url&server=netease&id=789&auth=expired' };
  assert.equal(findRefreshedSong([first, second], old), second);
  assert.equal(findRefreshedSong([first], old), undefined);
  assert.equal(findRefreshedSong([first], song), first);
  assert.equal(findRefreshedSong([first, song], song), undefined);
  assert.equal(findRefreshedSong([second], song), undefined);
});

test('official links use only valid NetEase IDs and never arbitrary query parameters', () => {
  const link = '?type=url&server=netease&id=789&auth=expired';
  assert.equal(neteaseUrl('123', { ...song, url: link }), 'https://music.163.com/song?id=789');
  assert.equal(neteaseUrl('123', { ...song, id: '456' }), 'https://music.163.com/song?id=456');
  assert.equal(neteaseUrl('123', { ...song, id: '456&extra', url: '?type=url&server=other&id=12' }), 'https://music.163.com/playlist?id=123');
  assert.equal(neteaseUrl('invalid'), 'https://music.163.com/');
});
