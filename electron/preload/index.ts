import { contextBridge, ipcRenderer } from 'electron'

/**
 * 所有跨桥参数一律基本类型（字符串/数字），彻底规避 contextBridge 的对象传递问题
 * （Vue Proxy 直接抛错；桥返回对象再传回会变 undefined）。
 */
function invoke(channel: string, ...args: (string | number | boolean | undefined)[]): Promise<unknown> {
  return ipcRenderer.invoke(channel, ...args).catch((err: Error) => {
    console.error(`[ipc:${channel}]`, err?.message ?? err)
    throw err
  })
}

const api = {
  window: {
    minimize: () => ipcRenderer.send('win:minimize'),
    maximizeToggle: () => ipcRenderer.send('win:maximizeToggle'),
    close: () => ipcRenderer.send('win:close'),
    quit: () => ipcRenderer.send('app:quit'),
    isMaximized: () => invoke('win:isMaximized'),
    onMaximizedChange: (cb: (v: boolean) => void) => {
      const fn = (_e: unknown, v: boolean) => cb(v)
      ipcRenderer.on('win:maximized', fn)
      return () => ipcRenderer.removeListener('win:maximized', fn)
    }
  },
  storage: {
    get: (key: string, fallbackJson: string) => invoke('storage:get', key, fallbackJson),
    set: (key: string, valueJson: string) => invoke('storage:set', key, valueJson)
  },
  login: {
    qrGenerate: () => invoke('login:qrGenerate'),
    qrPoll: (key: string) => invoke('login:qrPoll', key),
    logout: () => invoke('login:logout'),
    state: () => invoke('login:state'),
    password: (username: string, password: string) => invoke('login:password', username, password),
    smsSend: (tel: string) => invoke('login:smsSend', tel),
    smsLogin: (tel: string, code: string, captchaKey?: string) => invoke('login:smsLogin', tel, code, captchaKey),
    web: () => invoke('login:web')
  },
  bili: {
    search: (kw: string, page = 1) => invoke('bili:search', kw, page),
    searchUsers: (kw: string, page = 1) => invoke('bili:searchUsers', kw, page),
    view: (bvid: string, aid: number, page = 1) => invoke('bili:view', bvid, aid, page),
    space: (mid: number, pn = 1) => invoke('bili:space', mid, pn),
    rank: (kind: 'comprehensive' | 'new') => invoke('bili:rank', kind),
    popular: (pn = 1) => invoke('bili:popular', pn),
    regionRank: () => invoke('bili:regionRank'),
    favFolders: () => invoke('bili:favFolders'),
    favList: (mediaId: number, pn = 1) => invoke('bili:favList', mediaId, pn),
    comments: (aid: number, pn = 1) => invoke('bili:comments', aid, pn),
    coverData: (url: string) => invoke('bili:coverData', url)
  },
  player: {
    resolve: (aid: number, bvid: string, cid: number) => invoke('player:resolve', aid, bvid, cid)
  },
  lyrics: {
    get: (aid: number, bvid: string, cid: number, title: string, artist: string, prefer?: string) =>
      invoke('lyrics:get', aid, bvid, cid, title, artist, prefer)
  },
  download: {
    start: (aid: number, bvid: string, cid: number, title: string, artist: string) =>
      invoke('download:start', aid, bvid, cid, title, artist),
    cancel: (id: string) => invoke('download:cancel', id),
    list: () => invoke('download:list'),
    getDir: () => invoke('download:getDir'),
    chooseDir: () => invoke('download:chooseDir'),
    resetDir: () => invoke('download:resetDir'),
    openDir: () => invoke('download:openDir'),
    openFolder: (file: string) => invoke('download:openFolder', file),
    onProgress: (cb: (entry: unknown) => void) => {
      const fn = (_e: unknown, entry: unknown) => cb(entry)
      ipcRenderer.on('download:progress', fn)
      return () => ipcRenderer.removeListener('download:progress', fn)
    }
  },
  overlay: {
    state: () => invoke('overlay:state'),
    setEnabled: (enabled: boolean) => invoke('overlay:setEnabled', enabled),
    push: (payload: unknown) => ipcRenderer.send('overlay:lyric', payload),
    ready: () => ipcRenderer.send('overlay:ready'),
    onLyric: (cb: (payload: any) => void) => {
      const fn = (_e: unknown, payload: any) => cb(payload)
      ipcRenderer.on('overlay:lyric', fn)
      return () => ipcRenderer.removeListener('overlay:lyric', fn)
    }
  },
  tray: {
    onCommand: (cb: (cmd: string) => void) => {
      const fn = (_e: unknown, cmd: string) => cb(cmd)
      ipcRenderer.on('tray', fn)
      return () => ipcRenderer.removeListener('tray', fn)
    }
  }
}

contextBridge.exposeInMainWorld('bmf', api)

export type BmfApi = typeof api
