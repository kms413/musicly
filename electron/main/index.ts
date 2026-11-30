import { app, BrowserWindow, dialog, ipcMain, protocol, net, session, shell, Tray, Menu, nativeImage } from 'electron'
import path from 'node:path'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { ICON_PNG_BASE64, TRAY_PNG_BASE64 } from './assets.gen'
import * as bili from './bilibili'
import { getLyrics, type LyricSource } from './lyrics'
import { store } from './storage'
import { startDownload, cancelDownload, listDownloads, resolveDownloadDir } from './downloads'
import {
  createOverlay,
  destroyOverlay,
  isOverlayOpen,
  isTilingWM,
  replayLast,
  sendOverlay,
  type OverlayPayload
} from './overlay'

const APP_ICON = nativeImage.createFromBuffer(Buffer.from(ICON_PNG_BASE64, 'base64'))
const TRAY_ICON = nativeImage.createFromBuffer(Buffer.from(TRAY_PNG_BASE64, 'base64'))

// Wayland 支持（niri 等 Wayland 合成器自动启用，X11 环境自动回退）
app.commandLine.appendSwitch('ozone-platform-hint', 'auto')
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
// A/B 实验：禁用 Chromium 媒体会话（MPRIS），排查外部组件按暂停
app.commandLine.appendSwitch('disable-features', 'MediaSessionService')

// 媒体代理协议：给 B 站 CDN 音频/封面带上正确的 Referer
protocol.registerSchemesAsPrivileged([
  { scheme: 'bmmedia', privileges: { secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
])

const ALLOWED_HOST_RE = /^https?:\/\/([a-z0-9x-]+\.)*(bilibili\.com|bilibili\.cn|hdslb\.com|bilivideo\.com|bilivideo\.cn|akamaized\.net|acgvideo\.com)(:\d+)?\//

let win: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false

async function proxyResponse(req: Request): Promise<Response> {
  try {
    const u = new URL(req.url)
    let src = decodeURIComponent(u.searchParams.get('src') ?? '')
    if (src.startsWith('//')) src = `https:${src}`
    if (!ALLOWED_HOST_RE.test(src)) {
      console.error('[bmmedia] forbidden host:', src.slice(0, 80))
      return new Response(JSON.stringify({ error: 'forbidden host' }), { status: 403 })
    }
    const headers: Record<string, string> = {
      Referer: 'https://www.bilibili.com/',
      'User-Agent': bili.UA
    }
    const range = req.headers.get('range')
    if (range) headers.Range = range
    return net.fetch(src, { headers })
  } catch (err) {
    console.error('[bmmedia] proxy error:', err)
    return new Response(String(err), { status: 500 })
  }
}

function sendToRenderer(channel: string, ...args: unknown[]): void {
  win?.webContents.send(channel, ...args)
}

/**
 * 改名后 userData 目录从 “BiliMusic Fluent” 变成 “Musicly”：
 * 首次启动时把旧的 data.json（设置 / 歌单 / 收藏）搬过来，失败不影响启动。
 */
function migrateLegacyUserData(): void {
  try {
    const target = app.getPath('userData')
    const targetFile = join(target, 'data.json')
    if (existsSync(targetFile)) return
    const legacyDir = join(app.getPath('appData'), 'BiliMusic Fluent')
    const legacyFile = join(legacyDir, 'data.json')
    if (!existsSync(legacyFile)) return
    mkdirSync(target, { recursive: true })
    copyFileSync(legacyFile, targetFile)
    console.log('[migrate] 已从旧目录迁移数据:', legacyDir)
  } catch (err) {
    console.error('[migrate] 迁移失败（忽略）:', err)
  }
}

/** 字幕浮窗默认值：平铺 WM 关闭，普通桌面开启；用户显式设置优先 */
function overlayEnabled(): boolean {
  const settings = store.get<{ subtitleOverlay?: boolean }>('settings', {})
  return settings.subtitleOverlay ?? !isTilingWM()
}

/** 打开 B 站网页登录窗口，检测到 SESSDATA 即认为登录成功 */
function openWebLogin(): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const loginWin = new BrowserWindow({
      width: 460,
      height: 680,
      parent: win ?? undefined,
      modal: false,
      autoHideMenuBar: true,
      title: 'B 站网页登录',
      webPreferences: { session: session.defaultSession, contextIsolation: true, nodeIntegration: false }
    })
    let settled = false
    const finish = (ok: boolean): void => {
      if (settled) return
      settled = true
      clearInterval(timer)
      if (!loginWin.isDestroyed()) loginWin.close()
      resolve(ok)
    }
    const timer = setInterval(async () => {
      try {
        const cookies = await session.defaultSession.cookies.get({ domain: 'bilibili.com' })
        if (cookies.some((c) => c.name === 'SESSDATA' && c.value)) finish(true)
      } catch {
        /* 忽略单次读取失败 */
      }
    }, 1200)
    loginWin.on('closed', () => finish(false))
    void loginWin.loadURL('https://passport.bilibili.com/login')
    setTimeout(() => finish(false), 5 * 60 * 1000)
  })
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 980,
    minHeight: 640,
    show: false,
    frame: false,
    transparent: true,
    icon: APP_ICON,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  win.on('ready-to-show', () => win?.show())
  win.on('maximize', () => sendToRenderer('win:maximized', true))
  win.on('unmaximize', () => sendToRenderer('win:maximized', false))
  win.on('close', (e) => {
    if (!quitting && store.get('settings', { closeToTray: true }).closeToTray !== false) {
      e.preventDefault()
      win?.hide()
    }
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function showMainWindow(): void {
  if (!win) createWindow()
  win?.show()
  win?.focus()
}

function initTray(): void {
  tray = new Tray(TRAY_ICON)
  tray.setToolTip('Musicly')
  const menu = Menu.buildFromTemplate([
    { label: '显示主窗口', click: () => showMainWindow() },
    { type: 'separator' },
    { label: '播放 / 暂停', click: () => sendToRenderer('tray', 'toggle') },
    { label: '上一首', click: () => sendToRenderer('tray', 'prev') },
    { label: '下一首', click: () => sendToRenderer('tray', 'next') },
    { type: 'separator' },
    { label: '退出', click: () => { quitting = true; app.quit() } }
  ])
  tray.setContextMenu(menu)
  tray.on('click', () => showMainWindow())
}

function registerIpc(): void {
  // 窗口控制
  ipcMain.on('win:minimize', () => win?.minimize())
  ipcMain.on('win:maximizeToggle', () => (win?.isMaximized() ? win.unmaximize() : win?.maximize()))
  ipcMain.on('win:close', () => win?.close())
  ipcMain.handle('win:isMaximized', () => !!win?.isMaximized())
  ipcMain.on('app:quit', () => { quitting = true; app.quit() })

  // 存储（value 走 JSON 字符串，规避 contextBridge 对象传递问题）
  ipcMain.handle('storage:get', (_e, key: string, fallbackJson: string) => {
    let fallback: unknown
    try {
      fallback = fallbackJson === undefined ? undefined : JSON.parse(fallbackJson)
    } catch {
      fallback = undefined
    }
    return store.get(key, fallback)
  })
  ipcMain.handle('storage:set', (_e, key: string, valueJson: string) => {
    store.set(key, JSON.parse(valueJson))
    return true
  })

  // 登录
  ipcMain.handle('login:qrGenerate', () => bili.qrGenerate())
  ipcMain.handle('login:qrPoll', (_e, key: string) => bili.qrPoll(key))
  ipcMain.handle('login:logout', () => bili.clearCookies())
  ipcMain.handle('login:state', () => bili.navState())
  ipcMain.handle('login:password', (_e, username: string, password: string) =>
    bili.loginWithPassword(String(username ?? ''), String(password ?? ''))
  )
  ipcMain.handle('login:smsSend', (_e, tel: string) => bili.sendSmsCode(String(tel ?? '')))
  ipcMain.handle('login:smsLogin', (_e, tel: string, code: string, captchaKey?: string) =>
    bili.loginWithSms(String(tel ?? ''), String(code ?? ''), String(captchaKey ?? ''))
  )
  /** 网页登录兜底：passport 页面自己处理图形验证码，成功后 Cookie 落到默认 session */
  ipcMain.handle('login:web', () => openWebLogin())

  // B 站数据（全部基本类型参数）
  ipcMain.handle('bili:search', (_e, kw: string, page: number) => bili.search(kw, page))
  ipcMain.handle('bili:searchUsers', (_e, kw: string, page: number) => bili.searchUsers(kw, page))
  ipcMain.handle('bili:view', (_e, bvid: string, aid: number, page?: number) =>
    bili.viewDetail({ bvid: bvid || undefined, aid: aid || undefined }, page ?? 1)
  )
  ipcMain.handle('bili:space', (_e, mid: number, pn: number) => bili.spaceVideos(mid, pn))
  ipcMain.handle('bili:rank', (_e, kind: 'comprehensive' | 'new') => bili.musicRank(kind))
  ipcMain.handle('bili:popular', (_e, pn: number) => bili.popularGeneral(pn))
  ipcMain.handle('bili:regionRank', () => bili.regionRanking())
  ipcMain.handle('bili:favFolders', async () => {
    const state = await bili.navState()
    if (!state.isLogin || !state.mid) throw new bili.BiliError(-101, '请先扫码登录')
    return bili.favFolders(state.mid)
  })
  ipcMain.handle('bili:favList', (_e, mediaId: number, pn: number) => bili.favResources(mediaId, pn))
  ipcMain.handle('bili:comments', (_e, aid: number, pn: number) => bili.comments(aid, pn))
  ipcMain.handle('bili:coverData', async (_e, url: string) => {
    if (!/^https:\/\/([a-z0-9x-]+\.)*(hdslb\.com|bilibili\.com)\//.test(url)) return ''
    const res = await net.fetch(url, { headers: { Referer: 'https://www.bilibili.com/', 'User-Agent': bili.UA } })
    if (!res.ok) return ''
    const buf = Buffer.from(await res.arrayBuffer())
    const type = res.headers.get('content-type')?.split(';')[0] || 'image/jpeg'
    return `data:${type};base64,${buf.toString('base64')}`
  })

  // 播放解析与歌词（基本类型参数）
  ipcMain.handle('player:resolve', (_e, aid: number, bvid: string, cid: number) => bili.resolveAudio(aid, bvid, cid))
  ipcMain.handle('lyrics:get', (_e, aid: number, bvid: string, cid: number, title: string, artist: string, prefer?: LyricSource) =>
    getLyrics({ aid, bvid, cid, title: title ?? '', cover: '', artist: artist ?? '', duration: 0 }, prefer)
  )

  // 字幕浮窗
  ipcMain.handle('overlay:state', () => ({
    enabled: overlayEnabled(),
    open: isOverlayOpen(),
    tiling: isTilingWM()
  }))
  ipcMain.handle('overlay:setEnabled', (_e, enabled: boolean) => {
    const settings = store.get<Record<string, unknown>>('settings', {})
    store.set('settings', { ...settings, subtitleOverlay: !!enabled })
    if (enabled) {
      createOverlay(join(__dirname, '../preload/index.js'))
      setTimeout(replayLast, 700)
    } else {
      destroyOverlay()
    }
    return { enabled: !!enabled, open: isOverlayOpen() }
  })
  ipcMain.on('overlay:lyric', (_e, payload: OverlayPayload) => sendOverlay(payload))
  ipcMain.on('overlay:ready', () => replayLast())

  // 下载目录
  ipcMain.handle('download:getDir', () => resolveDownloadDir())
  ipcMain.handle('download:chooseDir', async () => {
    const options = {
      title: '选择下载目录',
      defaultPath: resolveDownloadDir(),
      properties: ['openDirectory', 'createDirectory'] as const
    }
    const res = win ? await dialog.showOpenDialog(win, { ...options, properties: [...options.properties] }) : await dialog.showOpenDialog({ ...options, properties: [...options.properties] })
    if (res.canceled || !res.filePaths[0]) return null
    const dir = res.filePaths[0]
    const settings = store.get<Record<string, unknown>>('settings', {})
    store.set('settings', { ...settings, downloadDir: dir })
    return dir
  })
  ipcMain.handle('download:resetDir', () => {
    const settings = store.get<Record<string, unknown>>('settings', {})
    store.set('settings', { ...settings, downloadDir: '' })
    return resolveDownloadDir()
  })
  ipcMain.handle('download:openDir', () => shell.openPath(resolveDownloadDir()))

  // 下载
  ipcMain.handle('download:start', (_e, aid: number, bvid: string, cid: number, title: string, artist: string) =>
    startDownload({ aid, bvid, cid, title: title ?? '', cover: '', artist: artist ?? '', duration: 0 })
  )
  ipcMain.handle('download:cancel', (_e, id: string) => cancelDownload(id))
  ipcMain.handle('download:list', () => listDownloads())
  ipcMain.handle('download:openFolder', (_e, file: string) => {
    const dir = path.dirname(file)
    if (path.isAbsolute(dir)) void shell.openPath(dir)
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => showMainWindow())

  app.whenReady().then(async () => {
    migrateLegacyUserData()
    app.setAppUserModelId('io.github.kms413.musicly')
    store.init()
    protocol.handle('bmmedia', proxyResponse)
    registerIpc()
    createWindow()
    if (overlayEnabled()) createOverlay(join(__dirname, '../preload/index.js'))
    initTray()
    // 后台预热匿名 Cookie（buvid3/bili_ticket），不阻塞窗口显示
    bili.navState().catch(() => {})

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('before-quit', () => {
    quitting = true
    store.flush()
  })

  app.on('window-all-closed', () => {
    if (quitting) {
      app.quit()
    } else {
      // 关闭到托盘：保持常驻
    }
  })
}
