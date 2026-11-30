/**
 * 桌面字幕浮窗：一个无边框、置顶、不进任务栏的小窗口，
 * 只显示当前歌词行与下一行，可拖动到任意位置。
 *
 * 平铺窗口管理器（niri / sway / i3 / hyprland …）里浮窗会抢走平铺格，
 * 所以默认关闭；检测不到平铺 WM 时默认开启。开关存在 settings.subtitleOverlay。
 */
import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'

export interface OverlayPayload {
  title: string
  artist: string
  line: string
  next: string
  playing: boolean
}

let overlay: BrowserWindow | null = null
let lastPayload: OverlayPayload | null = null

const WIDTH = 620
const HEIGHT = 132

const HTML = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8" />
<style>
  html, body { margin: 0; height: 100%; background: transparent; overflow: hidden; }
  body {
    font-family: 'Segoe UI Variable Display', 'Segoe UI', 'Noto Sans SC', system-ui, sans-serif;
    -webkit-user-select: none; user-select: none; cursor: default;
  }
  #box {
    -webkit-app-region: drag;
    box-sizing: border-box; height: 100%;
    display: flex; flex-direction: column; justify-content: center; gap: 2px;
    padding: 12px 22px 14px; text-align: center;
    border-radius: 14px;
    background: rgba(18, 20, 24, 0.62);
    border: 1px solid rgba(255, 255, 255, 0.1);
    box-shadow: 0 12px 34px rgba(0, 0, 0, 0.42);
    backdrop-filter: blur(26px) saturate(1.4);
    color: #fff;
  }
  #title {
    font-size: 11px; letter-spacing: 0.04em; color: rgba(255, 255, 255, 0.5);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  #line {
    font-size: 26px; line-height: 1.32; font-weight: 600; min-height: 34px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    text-shadow: 0 2px 14px rgba(0, 0, 0, 0.55);
    transition: opacity 180ms cubic-bezier(0.1, 0.9, 0.2, 1);
  }
  #line.empty { opacity: 0.45; font-weight: 500; font-size: 20px; }
  #next {
    font-size: 13px; line-height: 1.4; color: rgba(255, 255, 255, 0.5);
    min-height: 18px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  #dot { position: absolute; top: 10px; right: 12px; width: 5px; height: 5px; border-radius: 50%; background: #62abf5; }
  #dot.paused { background: rgba(255,255,255,.28); }
</style></head>
<body>
  <div id="box">
    <div id="dot"></div>
    <div id="title"></div>
    <div id="line" class="empty">Musicly</div>
    <div id="next"></div>
  </div>
  <script>
    const $ = (id) => document.getElementById(id)
    const render = (p) => {
      if (!p) return
      $('title').textContent = [p.title, p.artist].filter(Boolean).join(' · ') || 'Musicly'
      const line = $('line')
      line.textContent = p.line || (p.title ? '♪ ' + p.title : 'Musicly')
      line.classList.toggle('empty', !p.line)
      $('next').textContent = p.line ? p.next || '' : ''
      $('dot').classList.toggle('paused', !p.playing)
    }
    if (window.bmf && window.bmf.overlay) {
      window.bmf.overlay.onLyric(render)
      window.bmf.overlay.ready()
    }
  </script>
</body></html>`

/** 平铺 WM 判断：环境变量最可靠，桌面名兜底 */
export function isTilingWM(env: NodeJS.ProcessEnv = process.env): boolean {
  const markers = ['SWAYSOCK', 'I3SOCK', 'HYPRLAND_INSTANCE_SIGNATURE', 'NIRI_SOCKET', 'RIVER_SOCKET', 'BSPWM_SOCKET', 'DWL_SOCKET', 'TREESITTER_SOCKET']
  if (markers.some((key) => !!env[key])) return true
  const desktop = [env.XDG_CURRENT_DESKTOP, env.XDG_SESSION_DESKTOP, env.DESKTOP_SESSION, env.GDMSESSION]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return /niri|sway|i3|hyprland|river|bspwm|dwm|awesome|qtile|wayfire|labwc|spectrwm|xmonad|herbstluft|leftwm|mango/.test(desktop)
}

export function isOverlayOpen(): boolean {
  // 以「窗口存在」为准：ready-to-show 之前 isVisible() 还是 false
  return !!overlay && !overlay.isDestroyed()
}

export function createOverlay(preload: string): void {
  if (isOverlayOpen()) return
  const area = screen.getPrimaryDisplay().workArea
  overlay = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    x: Math.round(area.x + (area.width - WIDTH) / 2),
    y: area.y + area.height - HEIGHT - 96,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    hasShadow: false,
    show: false,
    title: 'Musicly 字幕浮窗',
    webPreferences: {
      preload,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  overlay.setAlwaysOnTop(true, 'screen-saver')
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  overlay.once('ready-to-show', () => overlay?.showInactive())
  overlay.on('closed', () => {
    overlay = null
  })
  void overlay.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(HTML)}`)
}

export function destroyOverlay(): void {
  if (overlay && !overlay.isDestroyed()) overlay.destroy()
  overlay = null
}

export function sendOverlay(payload: OverlayPayload): void {
  lastPayload = payload
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send('overlay:lyric', payload)
}

export function replayLast(): void {
  if (lastPayload) sendOverlay(lastPayload)
}

export function overlayPreloadPath(dirname: string): string {
  return join(dirname, '../preload/index.js')
}
