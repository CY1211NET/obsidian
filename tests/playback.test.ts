import assert from 'node:assert/strict';
import test from 'node:test';
import type { Song } from '../src/lib/netease.ts';
import { initialPlayer, playerReducer, wantsPlayback, type PlayerAction, type PlayerState } from '../src/lib/playback.ts';

const song = (id: string, url = 'https://example.invalid/' + id): Song =>
  ({ id, title: 'Track ' + id, author: 'Artist', url, pic: '', lrc: '' });

const run = (state: PlayerState, ...actions: PlayerAction[]) => actions.reduce(playerReducer, state);
const play = (...songs: Song[]) => run(initialPlayer('1'), { type: 'loaded', songs }, { type: 'toggle' });
const cycle = { type: 'cycle' } as const;
const ended = { type: 'ended', random: 0 } as const;
const error = { type: 'error', random: 0 } as const;
const toggle = { type: 'toggle' } as const;

test('single loop restarts the same source on completion but manual navigation still advances', () => {
  const state = run(play(song('1'), song('2')), cycle, cycle, { type: 'select', index: 1 });
  assert.equal(state.mode, 'single-loop');
  const repeat = run(state, ended);
  assert.equal(repeat.index, 1);
  assert.equal(repeat.status, 'playing');
  assert.ok(repeat.sourceKey > state.sourceKey);
  const next = run(repeat, { type: 'next', random: 0 });
  assert.equal(next.index, 0);
  assert.equal(run(next, { type: 'previous', random: 0 }).index, 1);
});

test('one-track playlists restart even when the index and URL never change', () => {
  let state = play(song('1'));
  for (const mode of ['list-loop', 'shuffle', 'single-loop']) {
    assert.equal(state.mode, mode);
    const repeat = run(state, ended);
    assert.equal(repeat.index, 0);
    assert.equal(repeat.status, 'playing');
    assert.ok(repeat.sourceKey > state.sourceKey);
    state = run(repeat, cycle);
  }
});

test('shuffle samples only other playable tracks and repeats the last remaining track', () => {
  const state = run(play(song('1'), song('2'), song('3')), cycle);
  const first = run(state, ended);
  assert.equal(first.index, 1);
  const last = run(first, { type: 'next', random: 0.99 });
  assert.equal(last.index, 2);
  const skipped = run(last, error, { type: 'refreshed', random: 0 }, error);
  assert.deepEqual([...skipped.failed], [2]);
  assert.equal(skipped.index, 0);
  assert.equal(run(skipped, { type: 'previous', random: 0.99 }).index, 1);
  const remaining = run(skipped, error, { type: 'refreshed', random: 0 }, error);
  assert.equal(remaining.index, 1);
  const repeated = run(remaining, ended);
  assert.equal(repeated.index, 1);
  assert.ok(repeated.sourceKey > remaining.sourceKey);
});

test('an expired source refreshes once, then skips on failure even in single loop', () => {
  const original = play(song('1'), song('2'));
  const refreshing = run(original, cycle, cycle, error);
  assert.equal(refreshing.status, 'refreshing');
  assert.equal(wantsPlayback(refreshing), true);
  const updated = song('1', 'https://example.invalid/fresh');
  const retry = run(refreshing, { type: 'refreshed', song: updated, random: 0 });
  assert.equal(retry.status, 'playing');
  assert.equal(retry.index, 0);
  assert.ok(retry.sourceKey > original.sourceKey);
  assert.deepEqual(retry.songs[0], updated);
  assert.deepEqual(original.songs[0], song('1'));
  const skipped = run(retry, error);
  assert.equal(skipped.index, 1);
  assert.equal(skipped.lastSkipped, 0);
  assert.deepEqual([...skipped.failed], [0]);
  assert.equal(run(skipped, error).status, 'refreshing');
});

test('missing links can be recovered or skipped, and manual selection retries a skipped track', () => {
  const state = play(song('1', ''), song('2'));
  const recovered = run(state, error, { type: 'refreshed', song: song('1'), random: 0 });
  assert.equal(recovered.index, 0);
  assert.ok(recovered.songs[0].url);
  const skipped = run(state, error, { type: 'refreshed', random: 0 });
  assert.equal(skipped.index, 1);
  assert.equal(skipped.lastSkipped, 0);
  const selected = run(skipped, { type: 'select', index: 0 });
  assert.equal(selected.index, 0);
  assert.equal(selected.failed.size, 0);
  assert.equal(selected.lastSkipped, null);
  assert.equal(selected.status, 'playing');
});

test('all failures stop playback until an explicit retry clears the failure history', () => {
  const noLink = { type: 'refreshed', random: 0 } as const;
  const exhausted = run(play(song('1', ''), song('2', '')), error, noLink, error, noLink);
  assert.equal(exhausted.status, 'exhausted');
  assert.equal(wantsPlayback(exhausted), false);
  assert.equal(exhausted.failed.size, 2);
  assert.equal(run(exhausted, ended, error, noLink), exhausted);
  const retry = run(exhausted, toggle);
  assert.equal(retry.status, 'playing');
  assert.ok(retry.sourceKey > exhausted.sourceKey);
  assert.equal(retry.failed.size, 0);
  assert.equal(retry.lastSkipped, null);
  assert.equal(run(retry, error).status, 'refreshing');
});

test('blocked playback (NotAllowedError) waits for a gesture without penalizing the track', () => {
  const state = play(song('1'), song('2'));
  const blocked = run(state, { type: 'blocked' }, error, ended);
  assert.equal(blocked.status, 'blocked');
  assert.equal(wantsPlayback(blocked), false);
  assert.equal(blocked.failed.size, 0);
  assert.equal(blocked.index, 0);
  const resumed = run(blocked, toggle);
  assert.equal(resumed.status, 'playing');
  assert.equal(resumed.index, 0);
});

test('pausing during refresh ignores the late response', () => {
  const paused = run(play(song('1')), error, toggle);
  assert.equal(paused.status, 'paused');
  assert.equal(run(paused, { type: 'refreshed', song: song('2'), random: 0 }), paused);
});

test('switching playlists preserves playback intent and mode, but resets track and failures', () => {
  const playing = run(play(song('1', ''), song('2')), cycle, error, { type: 'refreshed', random: 0 });
  for (const prior of [playing, run(playing, toggle), run(playing, error)]) {
    const loading = run(prior, { type: 'load', playlistId: '2' });
    assert.equal(loading.status, 'loading');
    assert.equal(loading.songs.length, 0);
    assert.ok(loading.sourceKey > prior.sourceKey);
    const loaded = run(loading, { type: 'load', playlistId: '3' }, { type: 'loaded', songs: [song('3')] });
    assert.equal(loaded.playlistId, '3');
    assert.equal(loaded.status, prior.status === 'paused' ? 'paused' : 'playing');
    assert.equal(loaded.mode, 'shuffle');
    assert.equal(loaded.index, 0);
    assert.equal(loaded.failed.size, 0);
    assert.equal(loaded.lastSkipped, null);
  }
});
