export interface Track {
  aid: number
  bvid: string
  cid: number
  title: string
  cover: string
  artist: string
  artistMid?: number
  duration: number
  desc?: string
  play?: number
}

export interface Playlist {
  id: string
  name: string
  tracks: Track[]
  createdAt: number
}

export interface RecentEntry {
  track: Track
  at: number
}

export interface LyricLine {
  time: number
  text: string
}

export interface LyricsResult {
  source: 'subtitle' | 'danmaku' | 'qq'
  sourceLabel: string
  lines: LyricLine[]
}

export interface UserState {
  isLogin: boolean
  mid: number
  uname: string
  avatar: string
  level: number
  vip: boolean
  vipLabel: string
  sign: string
  coins: number
  followers: number
}

export interface LoginResult {
  ok: boolean
  code: number
  message: string
  needCaptcha: boolean
  user?: UserState
}

/** 未登录时的空账号，避免各处写零散字面量 */
export const EMPTY_USER: UserState = {
  isLogin: false,
  mid: 0,
  uname: '',
  avatar: '',
  level: 0,
  vip: false,
  vipLabel: '',
  sign: '',
  coins: 0,
  followers: 0
}

export interface DownloadEntryLike {
  id: string
  title: string
  artist: string
  file: string
  received: number
  total: number
  status: 'downloading' | 'done' | 'error' | 'canceled'
  error?: string
}

export function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00'
  const s = Math.floor(sec % 60)
  const m = Math.floor((sec / 60) % 60)
  const h = Math.floor(sec / 3600)
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

/** 通过主进程代理取 B 站图片/音频（带 Referer） */
export function proxyUrl(src: string): string {
  // 协议相对地址（//i0.hdslb.com/...）先补全，否则主进程的域名白名单会拒掉
  const url = src.startsWith('//') ? `https:${src}` : src
  return `bmmedia://p?src=${encodeURIComponent(url)}`
}
