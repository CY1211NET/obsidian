export interface Song {
  title: string;
  author: string;
  url: string;
  pic: string;
  lrc: string;
  id?: string;
}

const meting = 'https://api.i-meto.com/meting/api';
const netease = 'https://music.163.com/';

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function validId(value: unknown): string | undefined {
  const id = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : text(value);
  return /^[1-9]\d{0,18}$/.test(id) ? id : undefined;
}

function mediaUrl(value: unknown): string {
  let raw = text(value);
  if (!raw || /[\u0000-\u001f\\]/.test(raw)) return '';
  // Resolve relative references against the metadata provider, never the blog.
  if (/^(?:[\w-]+\.)+[a-z]{2,}(?::\d+)?\//i.test(raw)) raw = 'https://' + raw;
  try {
    const url = new URL(raw, meting);
    if (url.protocol === 'http:') url.protocol = 'https:';
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    return url.href;
  } catch {
    return '';
  }
}

function songId(song: Song): string | undefined {
  const explicit = validId(song.id);
  if (explicit) return explicit;
  // Meting links may have changing signatures. Only their song ID is stable.
  for (const link of [song.url, song.lrc]) {
    const href = mediaUrl(link);
    if (!href) continue;
    const url = new URL(href);
    const params = url.searchParams;
    if (params.get('server') === 'netease' && ['url', 'lrc', 'song'].includes(params.get('type') ?? '')) {
      const id = validId(params.get('id'));
      if (id) return id;
    }
  }
}

function normalizeSong(item: unknown): Song | undefined {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return;
  const row = item as Record<string, unknown>;
  const title = text(row.title) || text(row.name);
  if (!title) return;
  const song: Song = {
    title,
    author: text(row.author) || text(row.artist),
    url: mediaUrl(row.url),
    pic: mediaUrl(row.pic),
    lrc: mediaUrl(row.lrc),
  };
  const id = validId(row.id) ?? songId(song);
  if (id) song.id = id;
  return song;
}

export async function fetchPlaylist(id: string, signal: AbortSignal): Promise<Song[]> {
  const playlist = validId(id);
  if (!playlist) throw new Error('Invalid NetEase playlist ID');
  signal.throwIfAborted();
  const request = new AbortController();
  const cancel = () => request.abort(signal.reason);
  signal.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => {
    request.abort(new DOMException('Playlist request timed out', 'TimeoutError'));
  }, 10_000);
  try {
    const response = await fetch(meting + '?server=netease&type=playlist&id=' + playlist, {
      signal: request.signal,
      cache: 'no-store',
      credentials: 'omit',
    });
    if (!response.ok) throw new Error('Playlist request failed (HTTP ' + response.status + ')');
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error('Invalid playlist response');
    if (!data.length) throw new Error('Empty playlist');
    const songs = data.map(normalizeSong).filter((song): song is Song => Boolean(song));
    if (!songs.length) throw new Error('No valid songs in playlist');
    return songs;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}

export function findRefreshedSong(songs: Song[], old: Song): Song | undefined {
  const id = songId(old);
  if (id) {
    const match = songs.find(song => songId(song) === id);
    if (match) return match;
  }
  const matches = songs.filter(song => song.title === old.title && song.author === old.author);
  if (matches.length !== 1 || (id && songId(matches[0]))) return;
  return matches[0];
}

export function neteaseUrl(playlistId: string, song?: Song): string {
  const id = song && songId(song);
  if (id) return netease + 'song?id=' + id;
  const playlist = validId(playlistId);
  return playlist ? netease + 'playlist?id=' + playlist : netease;
}
