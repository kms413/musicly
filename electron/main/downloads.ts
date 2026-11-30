/** 音频下载：B 站 DASH 音频流 → 下载目录（默认 ~/Music/Musicly）/*.m4a */
import { app, BrowserWindow } from 'electron'
import { createWriteStream, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { resolveAudio, UA, type TrackMeta } from './bilibili'
import { store } from './storage'

export interface DownloadEntry {
  id: string
  title: string
  artist: string
  file: string
  received: number
  total: number
  status: 'downloading' | 'done' | 'error' | 'canceled'
  error?: string
}

const controllers = new Map<string, AbortController>()

const DEFAULT_DIR_NAME = 'Musicly'

/** 生效的下载目录：设置里的自定义目录优先，否则 ~/Music/Musicly */
export function resolveDownloadDir(): string {
  const settings = store.get<{ downloadDir?: string }>('settings', {})
  const custom = String(settings.downloadDir ?? '').trim()
  if (custom) return custom
  return path.join(app.getPath('music'), DEFAULT_DIR_NAME)
}

function defaultDir(): string {
  return path.join(app.getPath('music'), DEFAULT_DIR_NAME)
}

/** 目录不可写时回落到默认目录，避免整次下载直接失败 */
function ensureDir(dir: string): string {
  try {
    mkdirSync(dir, { recursive: true })
    return dir
  } catch (err) {
    console.error('[download] 目录不可用，回落到默认目录:', dir, err)
    const fallback = defaultDir()
    mkdirSync(fallback, { recursive: true })
    return fallback
  }
}

/** 同名文件不覆盖：追加 (2)(3)… */
function uniqueFile(dir: string, base: string, ext: string): string {
  let file = path.join(dir, `${base}${ext}`)
  let n = 2
  while (existsSync(file)) {
    file = path.join(dir, `${base} (${n})${ext}`)
    n += 1
  }
  return file
}

function sanitize(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'untitled'
}

function emit(entry: DownloadEntry): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('download:progress', entry)
  }
}

export function listDownloads(): DownloadEntry[] {
  return store.get<DownloadEntry[]>('downloads', [])
}

function saveEntry(entry: DownloadEntry): void {
  const list = listDownloads().filter((d) => d.id !== entry.id)
  list.unshift(entry)
  store.set('downloads', list.slice(0, 200))
}

export async function startDownload(track: TrackMeta): Promise<DownloadEntry> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const audio = await resolveAudio(track.aid, track.bvid, track.cid)
  const dir = ensureDir(resolveDownloadDir())
  const file = uniqueFile(dir, `${sanitize(track.title)} - ${sanitize(track.artist)}`, '.m4a')

  const entry: DownloadEntry = {
    id,
    title: track.title,
    artist: track.artist,
    file,
    received: 0,
    total: audio.size,
    status: 'downloading'
  }
  saveEntry(entry)
  emit(entry)

  const ac = new AbortController()
  controllers.set(id, ac)

  try {
    const res = await fetch(audio.url, {
      headers: { 'User-Agent': UA, Referer: 'https://www.bilibili.com/' },
      signal: ac.signal
    })
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
    entry.total = Number(res.headers.get('content-length')) || audio.size
    const nodeStream = Readable.fromWeb(res.body as any)
    let received = 0
    nodeStream.on('data', (chunk: Buffer) => {
      received += chunk.length
      entry.received = received
      emit(entry)
    })
    await pipeline(nodeStream, createWriteStream(file))
    entry.status = 'done'
    entry.received = entry.total || received
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      entry.status = 'canceled'
    } else {
      entry.status = 'error'
      entry.error = String(err?.message ?? err)
    }
  } finally {
    controllers.delete(id)
    saveEntry(entry)
    emit(entry)
  }
  return entry
}

export function cancelDownload(id: string): void {
  controllers.get(id)?.abort()
}
