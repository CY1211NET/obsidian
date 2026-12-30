import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown, Disc3, ExternalLink, List, Music2, Pause, Play, Repeat, Repeat1,
  RotateCw, Shuffle, SkipBack, SkipForward, X,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useMusicPlayer } from '../hooks/useMusicPlayer';
import { neteaseUrl } from '../lib/netease';
import { wantsPlayback } from '../lib/playback';
import { cn } from '../lib/utils';

interface Playlist {
  id: string;
  name: string;
}

const iconButton = 'grid size-9 shrink-0 place-items-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800';
const linkStyle = 'inline-flex shrink-0 items-center gap-1 text-xs font-medium hover:underline';

export type MusicPanel = 'closed' | 'open' | 'minimized';

interface PlayerProps {
  playlists: Playlist[];
  defaultPlaylistId: string;
  compactOnDesktop: boolean;
  panel: MusicPanel;
  setPanel: (panel: MusicPanel) => void;
}

export function NeteasePlayer({ playlists, defaultPlaylistId, compactOnDesktop, panel, setPanel }: PlayerProps) {
  const zh = useLanguage().language === 'zh';
  const [official, setOfficial] = useState(true);
  const launcher = useRef<HTMLButtonElement>(null);
  const player = useMusicPlayer(defaultPlaylistId, !official && panel !== 'closed');
  const { state, dispatch } = player;
  const { playlistId } = state;
  const expanded = panel === 'open';

  function switchProvider(useOfficial: boolean) {
    if (useOfficial === official) return;
    dispatch({ type: 'load', playlistId, resume: false });
    setOfficial(useOfficial);
  }

  function close() {
    setPanel('closed');
    switchProvider(true);
    launcher.current?.focus();
  }

  return (
    <div className={cn('fixed bottom-5 left-4 z-[100] flex flex-col-reverse items-start gap-3 max-[350px]:left-2',
      !expanded && 'max-lg:hidden', compactOnDesktop ? 'lg:left-1 xl:left-5' : 'md:left-12')}
      onKeyDown={e => {
        if (expanded && e.key === 'Escape') {
          setPanel('minimized');
          launcher.current?.focus();
        }
      }}>
      <button ref={launcher} aria-controls="music-panel" aria-expanded={expanded}
        onClick={() => setPanel(expanded ? 'minimized' : 'open')}
        className="flex h-12 max-w-[min(280px,calc(100vw-2rem))] items-center gap-2.5 rounded-full border border-neutral-200 bg-white/95 px-3 text-sm font-medium text-neutral-900 shadow-lg backdrop-blur-xl dark:border-neutral-700 dark:bg-neutral-950/95 dark:text-neutral-100">
        {expanded ? <ChevronDown size={18} /> : <Disc3 size={24} className={cn('shrink-0', !official && wantsPlayback(state) && 'animate-[spin_8s_linear_infinite]')} />}
        <span className={cn('truncate', compactOnDesktop && !expanded && 'lg:max-[1650px]:sr-only')}>{expanded ? (zh ? '收起播放器' : 'Minimize') : official
          ? (zh ? '网易云音乐' : 'NetEase Music') : player.song?.title || (zh ? '站内播放' : 'Site player')}</span>
      </button>
      {panel !== 'closed' && (
        <section id="music-panel" hidden={!expanded} aria-label={zh ? '音乐播放器' : 'Music player'}
          className="w-[min(370px,calc(100vw-2rem))] max-[350px]:w-[calc(100vw-1rem)] max-[350px]:px-2 max-h-[calc(100dvh-6rem)] overflow-auto rounded-3xl border border-neutral-200 bg-white p-4 text-neutral-900 shadow-2xl dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-100">
          <div className="flex items-center justify-between gap-2">
            <div className="flex rounded-full bg-neutral-100 p-1 text-xs font-semibold dark:bg-neutral-900">
              {(['official', 'site'] as const).map(mode => {
                const isOfficial = mode === 'official';
                return (
                  <button key={mode} data-player-mode={mode} aria-pressed={isOfficial === official}
                    onClick={() => switchProvider(isOfficial)}
                    className={cn('rounded-full px-3 py-2', isOfficial === official
                      ? 'bg-white shadow-sm dark:bg-neutral-700' : 'text-neutral-500 dark:text-neutral-400')}>
                    {isOfficial ? (zh ? '网易云官方' : 'NetEase') : (zh ? '站内播放' : 'Site player')}
                  </button>
                );
              })}
            </div>
            <button className={iconButton} onClick={close} aria-label={zh ? '停止并关闭' : 'Stop and close'}><X size={17} /></button>
          </div>
          <div className="my-3 flex items-center gap-3">
            <select value={playlistId} aria-label={zh ? '选择歌单' : 'Playlist'}
              onChange={e => dispatch({ type: 'load', playlistId: e.target.value })}
              className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-transparent p-2 text-sm dark:border-neutral-700 dark:bg-neutral-900">
              {playlists.map(list => <option key={list.id} value={list.id}>{list.name}</option>)}
            </select>
            <a className={linkStyle} href={neteaseUrl(playlistId)} target="_blank" rel="noopener noreferrer">
              {zh ? '打开歌单' : 'Open playlist'} <ExternalLink size={13} />
            </a>
          </div>
          {official ? (
            <>
              <iframe key={playlistId} title={zh ? '网易云音乐官方播放器' : 'NetEase Music player'}
                className="h-[450px] w-full rounded-xl border-0 bg-white"
                src={'https://music.163.com/outchain/player?type=0&id=' + encodeURIComponent(playlistId) + '&auto=0&height=430'} />
              <p className="mt-3 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                {zh ? '收听会员歌曲，请点「打开歌单」并登录网易云。切换到「站内播放」可自动跳过无法播放的歌曲。'
                  : 'For member tracks, use “Open playlist” and sign in on NetEase. The site player automatically skips unavailable tracks.'}
              </p>
            </>
          ) : <SitePlayer player={player} zh={zh} />}
        </section>
      )}
    </div>
  );
}

function SitePlayer({ player, zh }: { player: ReturnType<typeof useMusicPlayer>; zh: boolean }) {
  const { state, dispatch, song, audioRef, time, duration, setDuration, seek } = player;
  const { playlistId, songs, index, mode, status, lastSkipped, failed } = state;
  const [showList, setShowList] = useState(true);
  const active = wantsPlayback(state);
  if (!song) {
    return (
      <div className="py-6 text-center text-sm" role="status">
        {status === 'loading' ? (zh ? '正在加载歌单…' : 'Loading playlist…') : (
          <>
            <p>{zh ? '歌单暂时无法加载，请重试或切换到网易云官方。' : 'Playlist unavailable. Retry or switch to NetEase.'}</p>
            <button onClick={() => dispatch({ type: 'load', playlistId })}
              className="mt-3 inline-flex items-center gap-2 rounded-full border px-4 py-2">
              <RotateCw size={14} />{zh ? '重试' : 'Retry'}
            </button>
          </>
        )}
      </div>
    );
  }
  const skipped = lastSkipped === null ? null : songs[lastSkipped];
  const notice = status === 'blocked' ? (zh ? '浏览器已阻止播放，请点击播放继续。' : 'Press play to allow playback.')
    : status === 'refreshing' ? (zh ? '播放失败，正在刷新链接并重试…' : 'Refreshing the link and retrying…')
    : status === 'exhausted' ? (zh ? '本歌单暂时没有可播放的歌曲。点击播放重试。' : 'No playable tracks. Press play to try again.')
    : skipped ? (zh ? '上次跳过：' : 'Last skipped: ') + skipped.title : '';

  return (
    <>
      <audio key={state.sourceKey} ref={audioRef} src={song.url || undefined} preload="none"
        onLoadedMetadata={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} />
      <div className="flex items-center gap-3 py-2">
        {song.pic ? <img className="size-12 rounded-full object-cover" src={song.pic} alt="" /> : <Music2 size={22} />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{song.title}</p>
          <p className="truncate text-xs text-neutral-500">{song.author}</p>
        </div>
        <a className={linkStyle} href={neteaseUrl(playlistId, song)} target="_blank" rel="noopener noreferrer">
          {zh ? '网易云' : 'NetEase'} <ExternalLink size={13} />
        </a>
      </div>
      <div className="flex items-center gap-2 text-[11px] tabular-nums">
        {formatTime(time)}
        <input type="range" min="0" max={duration || 1} step="0.1" disabled={!duration}
          value={Math.min(time, duration)} aria-label={zh ? '播放进度' : 'Seek'}
          onChange={e => seek(e.target.valueAsNumber)} className="min-w-0 flex-1 cursor-pointer accent-neutral-600" />
        {formatTime(duration)}
      </div>
      <div className="my-2 flex items-center justify-between">
        <button title="Play Mode" className={iconButton} onClick={() => dispatch({ type: 'cycle' })}
          aria-label={zh ? { 'list-loop': '列表循环', shuffle: '随机播放', 'single-loop': '单曲循环' }[mode] : mode}>
          {mode === 'single-loop' ? <Repeat1 size={17} /> : mode === 'shuffle' ? <Shuffle size={17} /> : <Repeat size={17} />}
        </button>
        <button className={iconButton} aria-label={zh ? '上一首' : 'Previous'}
          onClick={() => dispatch({ type: 'previous', random: Math.random() })}><SkipBack size={17} /></button>
        <button className="grid size-10 place-items-center rounded-full bg-neutral-900 text-white dark:bg-white dark:text-black"
          aria-label={active ? (zh ? '暂停' : 'Pause') : (zh ? '播放' : 'Play')} onClick={() => dispatch({ type: 'toggle' })}>
          {active ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <button className={iconButton} aria-label={zh ? '下一首' : 'Next'}
          onClick={() => dispatch({ type: 'next', random: Math.random() })}><SkipForward size={17} /></button>
        <button title="Song List" className={iconButton} aria-pressed={showList}
          aria-label={showList ? (zh ? '显示歌词' : 'Show lyrics') : (zh ? '显示歌曲列表' : 'Show tracks')}
          onClick={() => setShowList(!showList)}>{showList ? <List size={17} /> : <Music2 size={17} />}</button>
      </div>
      <p role="status" className="mb-2 text-xs leading-5 text-neutral-600 dark:text-neutral-300">{notice}</p>
      {showList ? (
        <div className="max-h-56 overflow-auto">
          {songs.map((track, i) => (
            <div key={i} className={cn('flex items-center rounded-xl text-xs', i === index && 'bg-neutral-100 dark:bg-neutral-800')}>
              <button className="flex min-w-0 flex-1 gap-2 p-3 text-left hover:underline"
                aria-current={i === index} onClick={() => dispatch({ type: 'select', index: i })}>
                <span className="text-neutral-500">{i + 1}</span>
                <span className="truncate font-medium">{track.title}</span>
                <span className="truncate text-neutral-500">{track.author}</span>
              </button>
              {failed.has(i) && (
                <a className={cn(linkStyle, 'p-2')} href={neteaseUrl(playlistId, track)} target="_blank" rel="noopener noreferrer">
                  {zh ? '已跳过' : 'Skipped'} <ExternalLink size={12} />
                </a>
              )}
            </div>
          ))}
        </div>
      ) : <Lyrics key={song.lrc} url={song.lrc} time={time} zh={zh} />}
    </>
  );
}

function Lyrics({ url, time, zh }: { url: string; time: number; zh: boolean }) {
  const [lines, setLines] = useState<{ time: number; text: string }[]>([]);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, credentials: 'omit' })
      .then(response => response.ok ? response.text() : '')
      .then(text => {
        if (controller.signal.aborted) return;
        const parsed = [];
        for (const line of text.split('\n')) {
          const match = line.match(/^\[(\d+):(\d{2}\.\d{2,3})\](.*)/);
          if (match?.[3].trim()) parsed.push({ time: Number(match[1]) * 60 + Number(match[2]), text: match[3].trim() });
        }
        setLines(parsed);
      })
      .catch(() => { if (!controller.signal.aborted) setLines([]); });
    return () => controller.abort();
  }, [url]);
  const next = lines.findIndex(line => line.time > time + 0.5);
  const current = next < 0 ? lines.length - 1 : Math.max(0, next - 1);
  return (
    <div className="flex min-h-28 flex-col items-center justify-center gap-2 text-center text-sm">
      {!lines.length && (zh ? '暂无歌词' : 'No lyrics available')}
      {lines.slice(Math.max(0, current - 1), current + 2).map(line => (
        <p key={line.time} className={line === lines[current] ? 'font-semibold' : 'opacity-50'}>{line.text}</p>
      ))}
    </div>
  );
}

function formatTime(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}
