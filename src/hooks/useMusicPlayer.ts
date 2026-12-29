import { useLayoutEffect, useReducer, useRef, useState } from 'react';
import { fetchPlaylist, findRefreshedSong, type Song } from '../lib/netease';
import { initialPlayer, playerReducer } from '../lib/playback';

export function useMusicPlayer(defaultPlaylistId: string, enabled: boolean) {
  const [state, dispatch] = useReducer(playerReducer, defaultPlaylistId, initialPlayer);
  const { status, sourceKey, playlistId } = state;
  const song = state.songs[state.index];
  const audioRef = useRef<HTMLAudioElement>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const cache = useRef<{ songs: Song[]; until: number } | null>(null);

  useLayoutEffect(() => {
    setTime(0);
    setDuration(0);
  }, [sourceKey]);

  useLayoutEffect(() => {
    if (!enabled || status === 'exhausted') {
      cache.current = null;
      return;
    }
    if (status !== 'loading' && status !== 'refreshing') return;
    const controller = new AbortController();
    const { signal } = controller;

    if (status === 'loading') {
      cache.current = null;
      fetchPlaylist(playlistId, signal).then(
        songs => { if (!signal.aborted) dispatch({ type: 'loaded', songs }); },
        () => { if (!signal.aborted) dispatch({ type: 'load-error' }); },
      );
      return () => controller.abort();
    }

    // A refresh returns links for the whole playlist. Reuse it across consecutive
    // failures and back off briefly if the metadata provider itself is down.
    const retry = window.setTimeout(async () => {
      if (!cache.current || Date.now() >= cache.current.until) {
        const songs = await fetchPlaylist(playlistId, signal).catch(() => []);
        if (signal.aborted) return;
        cache.current = { songs, until: Date.now() + 30_000 };
      }
      const fresh = findRefreshedSong(cache.current.songs, song);
      dispatch({ type: 'refreshed', song: fresh, random: Math.random() });
    }, 350);
    return () => {
      window.clearTimeout(retry);
      controller.abort();
    };
  }, [enabled, status, sourceKey, playlistId, song]);

  useLayoutEffect(() => {
    const audio = audioRef.current;
    if (!enabled || !audio || status !== 'playing') return;

    // Only one terminal event may win. A browser can both reject play() and
    // emit an error event, including after the user has moved to another song.
    let active = true;
    let timer: number | undefined;
    function finish(type: 'error' | 'ended' | 'blocked') {
      if (!active) return;
      active = false;
      window.clearTimeout(timer);
      if (type === 'blocked') dispatch({ type });
      else dispatch({ type, random: Math.random() });
    }
    const failed = () => finish('error');
    const ended = () => finish('ended');
    const blocked = () => finish('blocked');
    const waiting = () => {
      if (active && timer === undefined) timer = window.setTimeout(failed, 12_000);
    };
    const playing = () => {
      window.clearTimeout(timer);
      timer = undefined;
    };
    const progress = () => {
      if (audio.currentTime > 0 && !audio.paused && audio.readyState >= 3) playing();
      setTime(audio.currentTime);
    };
    const rejected = (error: unknown) => {
      if (error instanceof Error && error.name === 'NotAllowedError') blocked();
      else failed();
    };

    audio.addEventListener('error', failed);
    audio.addEventListener('ended', ended);
    audio.addEventListener('waiting', waiting);
    audio.addEventListener('stalled', waiting);
    audio.addEventListener('playing', playing);
    audio.addEventListener('timeupdate', progress);
    if (song.url) {
      waiting();
      try {
        audio.play().then(playing, rejected);
      } catch (error) {
        rejected(error);
      }
    } else {
      failed();
    }

    return () => {
      active = false;
      window.clearTimeout(timer);
      audio.removeEventListener('error', failed);
      audio.removeEventListener('ended', ended);
      audio.removeEventListener('waiting', waiting);
      audio.removeEventListener('stalled', waiting);
      audio.removeEventListener('playing', playing);
      audio.removeEventListener('timeupdate', progress);
      audio.pause();
    };
  }, [enabled, status, sourceKey, song]);

  function seek(value: number) {
    if (audioRef.current && duration > 0) {
      audioRef.current.currentTime = value;
      setTime(value);
    }
  }

  return { state, dispatch, song, audioRef, time, duration, setDuration, seek };
}
