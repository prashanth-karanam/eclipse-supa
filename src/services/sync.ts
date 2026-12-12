import { WatchlistItem } from '../types/media';
import { supabase } from './supabase';

const SYNC_CODE_KEY = 'eclipse_sync_code_v1';
const MEMBER_ID_KEY = 'eclipse_member_id_v1';
const MEMBER_NAME_KEY = 'eclipse_member_name_v1';
const CODE_PATTERN = /^[a-z0-9-]{4,32}$/;

export interface LeaderboardEntry {
  id: string;
  name: string;
  hours: number;
  episodes: number;
  chapters: number;
  completed: number;
  updatedAt: string;
}

export interface SyncMemberInput {
  id: string;
  name: string;
  hours: number;
  episodes: number;
  chapters: number;
  completed: number;
}

export function getMemberId(): string {
  try {
    const saved = localStorage.getItem(MEMBER_ID_KEY);
    if (saved) return saved;
    const id = Math.random().toString(36).slice(2, 10);
    localStorage.setItem(MEMBER_ID_KEY, id);
    return id;
  } catch {
    return 'local';
  }
}

export function getMemberName(): string {
  try {
    return localStorage.getItem(MEMBER_NAME_KEY) || 'Guest';
  } catch {
    return 'Guest';
  }
}

export function setMemberName(name: string): void {
  try {
    const clean = name.trim().slice(0, 24);
    if (clean) localStorage.setItem(MEMBER_NAME_KEY, clean);
    else localStorage.removeItem(MEMBER_NAME_KEY);
  } catch {}
}

export function getSyncCode(): string {
  try {
    const saved = localStorage.getItem(SYNC_CODE_KEY);
    if (saved && CODE_PATTERN.test(saved)) return saved;
  } catch {}
  return '';
}

export function setSyncCode(code: string): void {
  try {
    if (code) localStorage.setItem(SYNC_CODE_KEY, code);
    else localStorage.removeItem(SYNC_CODE_KEY);
  } catch {}
}

export function isValidSyncCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}

/** A short readable code, easy to type on a phone. */
export function makeSyncCode(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

/** Keep the newer copy of each title. */
export function mergeWatchlists(local: WatchlistItem[], remote: WatchlistItem[]): WatchlistItem[] {
  const map = new Map<string, WatchlistItem>();
  for (const item of [...local, ...remote]) {
    if (!item?.mediaId || !item.media) continue;
    const prev = map.get(item.mediaId);
    if (!prev) {
      map.set(item.mediaId, item);
      continue;
    }
    const prevTime = Date.parse(prev.lastWatched || '') || 0;
    const nextTime = Date.parse(item.lastWatched || '') || 0;
    if (nextTime >= prevTime) map.set(item.mediaId, item);
  }
  return [...map.values()].sort(
    (a, b) => (Date.parse(b.lastWatched || '') || 0) - (Date.parse(a.lastWatched || '') || 0)
  );
}

const NOT_SET_UP = 'Sync is not set up. Add the Supabase URL and anon key, then rebuild.';

export async function pullSync(code: string): Promise<WatchlistItem[]> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { data, error } = await supabase
    .from('libraries')
    .select('items')
    .eq('code', code)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Array.isArray(data?.items) ? (data.items as WatchlistItem[]) : [];
}

/** Only the timestamp, to skip big reads when nothing changed. */
export async function pullSyncStamp(code: string): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('libraries')
    .select('updated_at')
    .eq('code', code)
    .maybeSingle();
  if (error || !data?.updated_at) return null;
  return String(data.updated_at);
}

export async function pushSync(
  code: string,
  items: WatchlistItem[],
  member?: SyncMemberInput,
  _keepalive = false
): Promise<WatchlistItem[]> {
  if (!supabase) throw new Error(NOT_SET_UP);

  const { error } = await supabase.from('libraries').upsert(
    { code, items, updated_at: new Date().toISOString() },
    { onConflict: 'code' }
  );
  if (error) throw new Error(error.message);

  if (member) {
    await supabase.from('library_members').upsert(
      {
        code,
        member_id: member.id,
        name: member.name || 'Guest',
        hours: member.hours,
        episodes: member.episodes,
        chapters: member.chapters,
        completed: member.completed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'code,member_id' }
    );
  }

  return items;
}

export async function fetchLeaderboard(code: string): Promise<LeaderboardEntry[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('library_members')
    .select('member_id,name,hours,episodes,chapters,completed,updated_at')
    .eq('code', code)
    .order('hours', { ascending: false });
  if (error || !data) return [];
  return data.map((row: any) => ({
    id: String(row.member_id),
    name: String(row.name || 'Guest'),
    hours: Number(row.hours) || 0,
    episodes: Number(row.episodes) || 0,
    chapters: Number(row.chapters) || 0,
    completed: Number(row.completed) || 0,
    updatedAt: String(row.updated_at || ''),
  }));
}

export interface NetworkInfo {
  port: number;
  localUrl: string;
  lanUrls: string[];
  dataDir: string;
}

/** No local server in this build. */
export async function fetchNetworkInfo(): Promise<NetworkInfo | null> {
  return null;
}

export interface LocalBackupState {
  exists: boolean;
  watchlist?: WatchlistItem[];
  theme?: 'light' | 'dark';
  syncCode?: string;
  memberName?: string;
  updatedAt?: string;
}

/** No disk backup in this build; the browser keeps the library. */
export async function fetchLocalState(): Promise<LocalBackupState | null> {
  return null;
}

export async function saveLocalState(
  _state: {
    watchlist: WatchlistItem[];
    theme: 'light' | 'dark';
    syncCode: string;
    memberName: string;
  },
  _keepalive = false
): Promise<void> {}

export interface OtaUpdateStatus {
  supported: boolean;
  state: 'idle' | 'checking' | 'updating' | 'restarting' | 'error';
  step: string;
  currentSha: string;
  currentMessage: string;
  latestSha: string;
  latestMessage: string;
  latestDate: string;
  updateAvailable: boolean;
  checkedAt: string | null;
  error: string | null;
}

/** The hosted site updates itself on the next visit. */
export async function fetchUpdateStatus(_fresh = false): Promise<OtaUpdateStatus | null> {
  return null;
}

export async function triggerOtaUpdate(): Promise<OtaUpdateStatus | null> {
  throw new Error('This hosted app updates by itself. Reload the page.');
}
