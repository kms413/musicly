/**
 * window.bmf 的薄封装（见 electron/preload/index.ts）。
 * 桥层参数全部是基本类型；对象在此层组装/拆解。
 */
import type { LoginResult, UserState } from './types'

const b = () => window.bmf

export const api = {
  window: {
    minimize: () => b().window.minimize(),
    maximizeToggle: () => b().window.maximizeToggle(),
    close: () => b().window.close(),
    quit: () => b().window.quit(),
    isMaximized: () => b().window.isMaximized() as Promise<boolean>,
    onMaximizedChange: (cb: (v: boolean) => void) => b().window.onMaximizedChange(cb)
  },
  storage: {
    get: <T>(key: string, fallback: T): Promise<T> =>
      b().storage.get(key, JSON.stringify(fallback ?? null)) as Promise<T>,
    set: (key: string, value: unknown) => b().storage.set(key, JSON.stringify(value ?? null)) as Promise<boolean>
  },
  login: {
    qrGenerate: () =>
      b().login.qrGenerate() as Promise<{ url: string; key: string; expiresIn: number }>,
    qrPoll: (key: string) =>
      b().login.qrPoll(key) as Promise<{
        code: number
        ok: boolean
        expired: boolean
        message: string
        user?: UserState
      }>,
    logout: () => b().login.logout() as Promise<void>,
    state: () => b().login.state() as Promise<UserState>,
    password: (username: string, password: string) =>
      b().login.password(username, password) as Promise<LoginResult>,
    smsSend: (tel: string) =>
      b().login.smsSend(tel) as Promise<{ ok: boolean; code: number; message: string; captchaKey?: string }>,
    smsLogin: (tel: string, code: string, captchaKey?: string) =>
      b().login.smsLogin(tel, code, captchaKey) as Promise<LoginResult>,
    web: () => b().login.web() as Promise<boolean>
  },
  bili: {
    search: (kw: string, page = 1) => b().bili.search(kw, page) as Promise<{ videos: any[]; users: any[]; total: number }>,
    searchUsers: (kw: string, page = 1) => b().bili.searchUsers(kw, page) as Promise<any[]>,
    view: (ref: { bvid?: string; aid?: number }, page = 1) =>
      b().bili.view(ref.bvid ?? '', ref.aid ?? 0, page) as Promise<any>,
    space: (mid: number, pn = 1) => b().bili.space(mid, pn) as Promise<{ videos: any[]; total: number }>,
    rank: (kind: 'comprehensive' | 'new') => b().bili.rank(kind) as Promise<any[]>,
    popular: (pn = 1) => b().bili.popular(pn) as Promise<{ videos: any[]; total: number }>,
    regionRank: () => b().bili.regionRank() as Promise<any[]>,
    favFolders: () => b().bili.favFolders() as Promise<{ id: number; title: string; count: number }[]>,
    favList: (mediaId: number, pn = 1) => b().bili.favList(mediaId, pn) as Promise<{ videos: any[]; total: number }>,
    comments: (aid: number, pn = 1) => b().bili.comments(aid, pn) as Promise<{ items: any[]; total: number }>,
    coverData: (url: string) => b().bili.coverData(url) as Promise<string>
  },
  player: {
    resolve: (aid: number, bvid: string, cid: number) =>
      b().player.resolve(aid, bvid, cid) as Promise<{ url: string; size: number; bandwidth: number; id: number }>
  },
  lyrics: {
    get: (meta: { aid: number; bvid: string; cid: number; title: string; artist: string }, prefer?: string) =>
      b().lyrics.get(meta.aid, meta.bvid, meta.cid, meta.title, meta.artist, prefer) as Promise<any>
  },
  download: {
    start: (track: { aid: number; bvid: string; cid: number; title: string; artist: string }) =>
      b().download.start(track.aid, track.bvid, track.cid, track.title, track.artist) as Promise<any>,
    cancel: (id: string) => b().download.cancel(id) as Promise<void>,
    list: () => b().download.list() as Promise<any[]>,
    getDir: () => b().download.getDir() as Promise<string>,
    chooseDir: () => b().download.chooseDir() as Promise<string | null>,
    resetDir: () => b().download.resetDir() as Promise<string>,
    openDir: () => b().download.openDir() as Promise<void>,
    openFolder: (file: string) => b().download.openFolder(file) as Promise<void>,
    onProgress: (cb: (entry: any) => void) => b().download.onProgress(cb)
  },
  overlay: {
    state: () => b().overlay.state() as Promise<{ enabled: boolean; open: boolean; tiling: boolean }>,
    setEnabled: (enabled: boolean) =>
      b().overlay.setEnabled(enabled) as Promise<{ enabled: boolean; open: boolean }>,
    push: (payload: { title: string; artist: string; line: string; next: string; playing: boolean }) =>
      b().overlay.push(payload)
  },
  tray: {
    onCommand: (cb: (cmd: string) => void) => b().tray.onCommand(cb)
  }
}
