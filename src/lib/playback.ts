import type { Song } from './netease';

type Mode = 'list-loop' | 'shuffle' | 'single-loop';
type Status = 'loading' | 'unavailable' | 'paused' | 'playing' | 'refreshing' | 'blocked' | 'exhausted';

export interface PlayerState {
  playlistId: string;
  songs: Song[];
  index: number;
  mode: Mode;
  status: Status;
  resumeOnLoad: boolean;
  // Each new source gets its own audio element, even when a URL or index repeats.
  sourceKey: number;
  retried: boolean;
  failed: ReadonlySet<number>;
  lastSkipped: number | null;
}

export const initialPlayer = (playlistId: string): PlayerState => ({
  playlistId, songs: [], index: 0, mode: 'list-loop', status: 'loading',
  resumeOnLoad: false, sourceKey: 0, retried: false, failed: new Set(), lastSkipped: null,
});

export type PlayerAction =
  | { type: 'load'; playlistId: string; resume?: boolean }
  | { type: 'loaded'; songs: Song[] }
  | { type: 'load-error' | 'cycle' | 'toggle' | 'blocked' }
  | { type: 'select'; index: number }
  | { type: 'next' | 'previous' | 'ended' | 'error'; random: number }
  | { type: 'refreshed'; song?: Song; random: number };

export function wantsPlayback(state: PlayerState) {
  return state.status === 'playing' || state.status === 'refreshing';
}

function start(state: PlayerState, index: number): PlayerState {
  return { ...state, index, status: 'playing', retried: false, sourceKey: state.sourceKey + 1 };
}

function advance(state: PlayerState, random: number, step = 1): PlayerState {
  const { index, songs, mode, failed } = state;
  if (failed.size === songs.length) return { ...state, status: 'exhausted' };
  if (mode === 'shuffle') {
    const choices = songs.map((_, i) => i).filter(i => i !== index && !failed.has(i));
    return start(state, choices[Math.floor(random * choices.length)] ?? index);
  }
  let next = index;
  do {
    next = (next + step + songs.length) % songs.length;
  } while (failed.has(next));
  return start(state, next);
}

function skip(state: PlayerState, random: number) {
  const failed = new Set(state.failed).add(state.index);
  return advance({ ...state, failed, lastSkipped: state.index }, random);
}

export function playerReducer(state: PlayerState, action: PlayerAction): PlayerState {
  switch (action.type) {
    case 'load':
      return {
        ...initialPlayer(action.playlistId), mode: state.mode, sourceKey: state.sourceKey + 1,
        resumeOnLoad: action.resume ?? (wantsPlayback(state) || state.resumeOnLoad),
      };
    case 'loaded':
      if (!action.songs.length) return { ...state, status: 'unavailable' };
      return { ...state, songs: action.songs, resumeOnLoad: false, status: state.resumeOnLoad ? 'playing' : 'paused' };
    case 'load-error':
      return { ...state, status: 'unavailable' };
    case 'cycle':
      return { ...state, mode: state.mode === 'list-loop' ? 'shuffle' : state.mode === 'shuffle' ? 'single-loop' : 'list-loop' };
    case 'toggle':
      if (!state.songs.length) return state;
      if (state.status === 'exhausted') return start({ ...state, failed: new Set(), lastSkipped: null }, state.index);
      if (state.status === 'refreshing') return { ...state, status: 'paused', sourceKey: state.sourceKey + 1 };
      return { ...state, status: wantsPlayback(state) ? 'paused' : 'playing' };
    case 'select': {
      if (!state.songs[action.index]) return state;
      const failed = new Set(state.failed);
      failed.delete(action.index);
      return start({ ...state, failed, lastSkipped: null }, action.index);
    }
    case 'next':
    case 'previous':
      if (!state.songs.length) return state;
      return advance(state.status === 'exhausted' ? { ...state, failed: new Set(), lastSkipped: null } : state,
        action.random, action.type === 'previous' ? -1 : 1);
    case 'ended':
      if (state.status !== 'playing') return state;
      return state.mode === 'single-loop' ? start(state, state.index) : advance(state, action.random);
    case 'blocked':
      return state.status === 'playing' ? { ...state, status: 'blocked' } : state;
    case 'error':
      if (state.status !== 'playing') return state;
      return state.retried ? skip(state, action.random) : { ...state, status: 'refreshing' };
    case 'refreshed': {
      if (state.status !== 'refreshing') return state;
      const song = action.song ?? state.songs[state.index];
      if (!song.url) return skip(state, action.random);
      const songs = state.songs.slice();
      songs[state.index] = song;
      return { ...start(state, state.index), songs, retried: true };
    }
  }
}
