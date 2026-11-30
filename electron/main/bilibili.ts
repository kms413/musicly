/**
 * Bilibili API 客户端（净室实现）
 * 通过 Electron net.fetch 走默认 session，二维码登录后的 Cookie 自动携带。
 */
import { net, session, BrowserWindow } from 'electron'
import { inflateRawSync, inflateSync } from 'node:zlib'
import { clearWbiKeys, getCachedWbiKeys, getMixinKey, setWbiKeys, signWbi } from './wbi'

export const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export interface TrackMeta {
  aid: number
  bvid: string
  cid: number
  title: string
  cover: string
  artist: string
  artistMid?: number
  duration: number
  desc?: string
  pubdate?: number
  play?: number
}

export interface AudioResult {
  url: string
  size: number
  bandwidth: number
  id: number
}

export interface SubtitleTrackInfo {
  lan: string
  lanDoc: string
  url: string
  ai: boolean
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

export class BiliError extends Error {
  code: number
  constructor(code: number, message: string) {
    super(message)
    this.code = code
  }
}

function stripTags(s: unknown): string {
  if (!s) return ''
  return String(s)
    .replace(/<em[^>]*>/g, '')
    .replace(/<\/em>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim()
}

/** B 站接口会返回 `//i0.hdslb.com/...` 这种协议相对地址，统一补全为 https */
function toHttps(u: unknown): string {
  const s = String(u ?? '').trim()
  if (!s) return ''
  if (s.startsWith('//')) return `https:${s}`
  if (s.startsWith('http://')) return `https://${s.slice(7)}`
  return s
}

/** "3:45" | 225 → 秒 */
function toSeconds(d: unknown): number {
  if (typeof d === 'number') return d
  if (typeof d === 'string' && d.includes(':')) {
    const parts = d.split(':').map(Number)
    return parts.reduce((acc, p) => acc * 60 + p, 0)
  }
  return Number(d) || 0
}

/** 全局请求节奏阀：串行 + 间隔，避免突发触发 B 站风控 */
let gate: Promise<void> = Promise.resolve()
const GATE_DELAY = 380
function pace(): Promise<void> {
  const run = gate.then(() => new Promise<void>((r) => setTimeout(r, GATE_DELAY)))
  gate = run.catch(() => {})
  return run
}

async function rawFetch(url: string, extraHeaders: Record<string, string> = {}): Promise<Response> {
  await pace()
  return net.fetch(url, {
    headers: {
      'User-Agent': UA,
      Referer: 'https://www.bilibili.com/',
      Origin: 'https://www.bilibili.com',
      ...extraHeaders
    }
  })
}

async function biliJson<T = any>(url: string, extraHeaders?: Record<string, string>): Promise<T> {
  let lastRisk = false
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await rawFetch(url, extraHeaders)
    if (!res.ok) throw new BiliError(res.status, `HTTP ${res.status}: ${url}`)
    const json = (await res.json()) as { code: number; message?: string; data: T }
    if (json.code !== 0) {
      lastRisk = json.code === -352 || json.code === -412
      if (lastRisk && attempt < 2) {
        // 风控：刷新设备票据 + 退避后重试
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)))
        await ensureAnonymousCookies(true)
        continue
      }
      throw new BiliError(json.code, json.message || `API 错误 ${json.code}`)
    }
    return json.data
  }
  throw new BiliError(-1, '请求错误')
}

let riskRetried = false

/* ---------------- WBI ---------------- */

/** 匿名访问 B 站 API 需要 buvid3/buvid4 + bili_ticket 设备 cookie */
let anonCookieTried = false
async function ensureAnonymousCookies(force = false): Promise<void> {
  if (anonCookieTried && !force) return
  anonCookieTried = true
  const ses = session.defaultSession
  try {
    const existing = await ses.cookies.get({ name: 'buvid3', domain: '.bilibili.com' })
    if (!existing.length) {
      const d = await biliJson<any>('https://api.bilibili.com/x/frontend/finger/spi')
      if (d?.b_3) {
        const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365 * 2
        const base = { url: 'https://www.bilibili.com/', domain: '.bilibili.com', path: '/', expirationDate: exp }
        await ses.cookies.set({ ...base, name: 'buvid3', value: d.b_3 })
        if (d.b_4) await ses.cookies.set({ ...base, name: 'buvid4', value: d.b_4 })
      }
    }
  } catch {
    /* 忽略 */
  }
  // bili_ticket 由 B 站页面 JS 自签：隐藏窗口加载主站，等待票据 cookie 真正落盘
  try {
    const ticket = await ses.cookies.get({ name: 'bili_ticket', domain: '.bilibili.com' })
    if (!ticket.length) {
      const win = new BrowserWindow({ show: false, width: 900, height: 600, webPreferences: { sandbox: true } })
      try {
        await win.loadURL('https://www.bilibili.com/')
        for (let i = 0; i < 12; i++) {
          await new Promise((r) => setTimeout(r, 500))
          const t = await ses.cookies.get({ name: 'bili_ticket', domain: '.bilibili.com' })
          if (t.length) break
        }
      } catch {
        /* 页面加载失败也继续 */
      } finally {
        const names = (await ses.cookies.get({ domain: 'bilibili.com' })).map((c) => c.name).join(',')
        console.log('[cookies] 隐藏窗口后:', names.slice(0, 200))
        win.destroy()
      }
    }
  } catch {
    /* 忽略 */
  }
}

/** nav 即使未登录（code -101）也会返回 wbi_img，这里不按 code 抛错 */
async function fetchNavData(): Promise<any> {
  const res = await rawFetch('https://api.bilibili.com/x/web-interface/nav')
  if (!res.ok) throw new BiliError(res.status, `HTTP ${res.status}`)
  const json = (await res.json()) as { code: number; data: any }
  return json.data ?? {}
}

async function ensureMixinKey(): Promise<string> {
  await ensureAnonymousCookies()
  let keys = getCachedWbiKeys()
  if (!keys) {
    const nav = await fetchNavData()
    const img = nav?.wbi_img?.img_url ?? ''
    const sub = nav?.wbi_img?.sub_url ?? ''
    const imgKey = img.split('/').pop()?.replace(/\.png$/, '') ?? ''
    const subKey = sub.split('/').pop()?.replace(/\.png$/, '') ?? ''
    if (!imgKey || !subKey) throw new BiliError(-1, '无法获取 WBI 密钥')
    setWbiKeys(imgKey, subKey)
    keys = getCachedWbiKeys()
  }
  return getMixinKey(keys!.imgKey, keys!.subKey)
}

async function wbiGet<T = any>(path: string, params: Record<string, unknown>): Promise<T> {
  const mixinKey = await ensureMixinKey()
  const signed = signWbi(params, mixinKey)
  const qs = Object.entries(signed)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&')
  return biliJson<T>(`https://api.bilibili.com${path}?${qs}`)
}

/* ---------------- 账号 ---------------- */

/** 账号状态：nav 接口一次性给出昵称、头像、等级、会员、硬币、粉丝数 */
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

const VIP_LABEL: Record<number, string> = { 1: '大会员', 2: '年度大会员' }

export async function navState(): Promise<UserState> {
  await ensureAnonymousCookies()
  const d = await fetchNavData()
  const vip = Number(d?.vipStatus ?? 0) === 1
  return {
    isLogin: !!d?.isLogin,
    mid: Number(d?.mid ?? 0),
    uname: String(d?.uname ?? ''),
    avatar: toHttps(d?.face),
    level: Number(d?.level_info?.current_level ?? 0),
    vip,
    vipLabel: vip ? VIP_LABEL[Number(d?.vipType ?? 1)] ?? '大会员' : '',
    sign: String(d?.sign ?? ''),
    coins: Number(d?.money ?? 0),
    followers: Number(d?.follower ?? 0)
  }
}

/** 扫码成功后立即把 Cookie 落到磁盘，避免异常退出丢登录态 */
async function flushCookies(): Promise<void> {
  try {
    await session.defaultSession.cookies.flushStore()
  } catch (err) {
    console.error('[cookies] flush failed:', err)
  }
}

/* ---------------- 搜索 / 详情 ---------------- */

export interface SearchResults {
  videos: TrackMeta[]
  users: { mid: number; uname: string; sign: string; avatar: string; fans: number }[]
  total: number
}

export async function search(keyword: string, page = 1): Promise<SearchResults> {
  const d = await wbiGet<any>('/x/web-interface/wbi/search/type', {
    search_type: 'video',
    keyword,
    page,
    page_size: 20
  })
  const videos: TrackMeta[] = (d?.result ?? [])
    .filter((r: any) => r.type === 'video')
    .map((r: any) => ({
      aid: Number(r.aid),
      bvid: r.bvid,
      cid: 0,
      title: stripTags(r.title),
      cover: toHttps(r.pic),
      artist: stripTags(r.author),
      artistMid: r.mid,
      duration: toSeconds(r.duration),
      play: r.play,
      pubdate: r.pubdate,
      desc: stripTags(r.description)
    }))
  return { videos, users: [], total: d?.numResults ?? videos.length }
}

export async function searchUsers(keyword: string, page = 1) {
  const d = await wbiGet<any>('/x/web-interface/wbi/search/type', {
    search_type: 'bili_user',
    keyword,
    page,
    page_size: 20
  })
  return (d?.result ?? []).map((r: any) => ({
    mid: r.mid,
    uname: stripTags(r.uname),
    sign: stripTags(r.usign),
    avatar: toHttps(r.avatar),
    fans: r.fans
  }))
}

export async function viewDetail(ref: { bvid?: string; aid?: number }, page = 1): Promise<TrackMeta> {
  const q = ref.bvid ? `bvid=${ref.bvid}` : `aid=${ref.aid}`
  const d = await biliJson<any>(`https://api.bilibili.com/x/web-interface/view?${q}`)
  const p = (d?.pages ?? [])[page - 1] ?? d?.pages?.[0]
  return {
    aid: d.aid,
    bvid: d.bvid,
    cid: p?.cid ?? d.cid,
    title: stripTags(p?.part && d.pages.length > 1 ? `${d.title} · ${p.part}` : d.title),
    cover: toHttps(d.pic),
    artist: d?.owner?.name ?? '',
    artistMid: d?.owner?.mid,
    duration: p?.duration ?? d.duration,
    desc: stripTags(d.desc),
    pubdate: d.pubdate,
    play: d.stat?.view
  }
}

export async function spaceVideos(mid: number, pn = 1): Promise<{ videos: TrackMeta[]; total: number }> {
  const d = await wbiGet<any>('/x/space/wbi/arc/search', { mid, ps: 25, pn, order: 'pubdate' })
  const videos: TrackMeta[] = (d?.list?.vlist ?? []).map((r: any) => ({
    aid: Number(r.aid),
    bvid: r.bvid,
    cid: 0,
    title: stripTags(r.title),
    cover: toHttps(r.pic),
    artist: stripTags(r.author),
    artistMid: mid,
    duration: toSeconds(r.length),
    play: r.play,
    pubdate: r.created
  }))
  return { videos, total: d?.page?.count ?? videos.length }
}

/* ---------------- 播放 ---------------- */

export async function resolveAudio(aid: number, bvid: string, cid: number): Promise<AudioResult> {
  const d = await wbiGet<any>('/x/player/wbi/playurl', {
    aid,
    bvid,
    cid,
    qn: 0,
    fnval: 16,
    fnver: 0,
    fourk: 1,
    platform: 'web'
  })
  const audios: any[] = d?.dash?.audio ?? []
  if (!audios.length) throw new BiliError(-404, '没有可用的音频流（可能需要登录或视频不可见）')
  const best = [...audios].sort((a, b) => (b.bandwidth ?? 0) - (a.bandwidth ?? 0))[0]
  // PCDN 地址可能是 http + 非标端口，保持原协议（代理进程侧会补 Referer）
  return {
    url: String(best.baseUrl || best.base_url),
    size: best.size ?? 0,
    bandwidth: best.bandwidth ?? 0,
    id: best.id
  }
}

/* ---------------- 字幕 / 弹幕 / 歌词素材 ---------------- */

export async function listSubtitles(aid: number, cid: number): Promise<SubtitleTrackInfo[]> {
  let d: any = null
  try {
    d = await wbiGet<any>('/x/player/wbi/v2', { aid, cid })
  } catch (err: any) {
    // wbi 版本偶发 -352 风控；未签名的 /x/player/v2 同样返回字幕列表
    console.error('[subtitle] wbi 接口失败，回退未签名接口:', err?.message ?? err)
  }
  if (!d) {
    const res = await rawFetch(`https://api.bilibili.com/x/player/v2?aid=${aid}&cid=${cid}`)
    if (!res.ok) throw new BiliError(res.status, `字幕列表获取失败 HTTP ${res.status}`)
    const json = (await res.json()) as { code: number; message?: string; data: any }
    if (json.code !== 0) throw new BiliError(json.code, json.message || '字幕列表获取失败')
    d = json.data
  }
  const subs: any[] = d?.subtitle?.subtitles ?? []
  return subs.map((s) => ({
    lan: s.lan,
    lanDoc: s.lan_doc ?? s.lan,
    url: toHttps(s.subtitle_url),
    ai: String(s.lan).includes('ai')
  }))
}

export async function fetchSubtitleBody(url: string): Promise<LyricLine[]> {
  const res = await rawFetch(url)
  if (!res.ok) throw new BiliError(res.status, `字幕获取失败 HTTP ${res.status}`)
  const json = (await res.json()) as { body: { from: number; to: number; content: string }[] }
  return (json.body ?? [])
    .map((b) => ({ time: Number(b.from) || 0, text: stripTags(b.content) }))
    .filter((l) => l.text)
    .sort((a, b) => a.time - b.time)
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
}

/** 弹幕 → 歌词行：按 1 秒分桶，桶内保留最长弹幕，过滤复读 */
const DANMAKU_ENDPOINTS = [
  (cid: number) => `https://comment.bilibili.com/${cid}.xml`,
  (cid: number) => `https://api.bilibili.com/x/v1/dm/list.so?oid=${cid}`
]

export async function danmakuLines(cid: number): Promise<LyricLine[]> {
  let buf: Buffer | null = null
  let lastStatus = 0
  for (const build of DANMAKU_ENDPOINTS) {
    const url = build(cid)
    try {
      const res = await rawFetch(url)
      if (!res.ok) {
        lastStatus = res.status
        console.error(`[danmaku] ${url} → HTTP ${res.status}`)
        continue
      }
      const body = Buffer.from(await res.arrayBuffer())
      // 压缩的 XML（Content-Encoding 可能缺失）先解压再判断
      const head = body.subarray(0, 200).toString('latin1')
      if (head.includes('<d p=') || head.includes('<i>')) {
        buf = body
        break
      }
      buf = body
    } catch (err: any) {
      console.error(`[danmaku] ${url} → ${err?.message ?? err}`)
    }
  }
  if (!buf) throw new BiliError(lastStatus || -1, `弹幕获取失败 HTTP ${lastStatus || '?'}`)
  // 响应是 deflate 压缩的 XML（Content-Encoding 可能缺失），手动解压兜底
  let xml = buf.toString('utf-8')
  if (!xml.includes('<d p=')) {
    try {
      xml = inflateRawSync(buf).toString('utf-8')
    } catch {
      try {
        xml = inflateSync(buf).toString('utf-8')
      } catch {
        /* 都解不开，用原文 */
      }
    }
  }
  if (!xml.includes('<d p=')) {
    console.error(`[danmaku] cid=${cid} 未解析到弹幕 XML，前 60 字节:`, buf.subarray(0, 60).toString('latin1'))
    return []
  }
  const out: LyricLine[] = []
  const re = /<d p="([^"]+)"[^>]*>([\s\S]*?)<\/d>/g
  let m: RegExpExecArray | null
  const buckets = new Map<number, { text: string; count: number }>()
  while ((m = re.exec(xml))) {
    const p = m[1].split(',')
    const mode = Number(p[1])
    if (mode > 5) continue // 过滤特殊弹幕
    const t = Math.floor(Number(p[0]) || 0)
    const text = decodeXmlEntities(m[2]).trim()
    if (!text || /^[\s\d\W]*$/.test(text)) continue
    const b = buckets.get(t)
    if (b) {
      b.count++
      if (text.length > b.text.length) b.text = text
    } else {
      buckets.set(t, { text, count: 1 })
    }
  }
  let lastText = ''
  for (const t of [...buckets.keys()].sort((a, b) => a - b)) {
    const { text } = buckets.get(t)!
    if (text === lastText) continue
    lastText = text
    out.push({ time: t, text })
  }
  return out
}

/* ---------------- 排行 / 推荐 ---------------- */

function normalizeRankItem(r: any): TrackMeta {
  return {
    aid: Number(r.aid ?? r.id ?? 0),
    bvid: r.bvid ?? '',
    cid: 0,
    title: stripTags(r.title),
    cover: toHttps(r.cover ?? r.pic),
    artist: stripTags(r.author ?? r.uname ?? r?.owner?.name ?? ''),
    artistMid: r.mid ?? r?.owner?.mid,
    duration: toSeconds(r.duration ?? r.length),
    play: r.play ?? r.stat?.view,
    pubdate: r.pubdate
  }
}

export async function musicRank(kind: 'comprehensive' | 'new'): Promise<TrackMeta[]> {
  const path =
    kind === 'comprehensive'
      ? '/x/centralization/interface/music/comprehensive/web/rank'
      : '/x/centralization/interface/new/music'
  const d = await biliJson<any>(`https://api.bilibili.com${path}`)
  const list = d?.list ?? d?.data ?? d ?? []
  return (Array.isArray(list) ? list : []).slice(0, 50).map(normalizeRankItem).filter((t) => t.bvid || t.aid)
}

export async function popularGeneral(pn = 1): Promise<{ videos: TrackMeta[]; total: number }> {
  const d = await biliJson<any>(`https://api.bilibili.com/x/web-interface/popular?ps=20&pn=${pn}`)
  const videos: TrackMeta[] = (d?.list ?? d?.items ?? []).map(normalizeRankItem)
  return { videos, total: d?.num ?? videos.length }
}

export async function regionRanking(): Promise<TrackMeta[]> {
  const d = await biliJson<any>('https://api.bilibili.com/x/web-interface/ranking/v2?rid=3&type=all')
  return (d?.list ?? []).slice(0, 50).map(normalizeRankItem)
}

/* ---------------- 收藏夹 ---------------- */

export async function favFolders(mid: number): Promise<{ id: number; title: string; count: number }[]> {
  const d = await biliJson<any>(`https://api.bilibili.com/x/v3/fav/folder/created/list-all?up_mid=${mid}`)
  return (d?.list ?? []).map((f: any) => ({ id: f.id, title: f.title, count: f.media_count }))
}

export async function favResources(mediaId: number, pn = 1): Promise<{ videos: TrackMeta[]; total: number }> {
  const d = await biliJson<any>(
    `https://api.bilibili.com/x/v3/fav/resource/list?media_id=${mediaId}&pn=${pn}&ps=20&order=mtime&type=0&tid=0&platform=web`
  )
  const videos: TrackMeta[] = (d?.medias ?? [])
    .filter((r: any) => r?.bvid)
    .map((r: any) => ({
      aid: Number(r.id),
      bvid: r.bvid,
      cid: 0,
      title: stripTags(r.title),
      cover: toHttps(r.cover),
      artist: r?.upper?.name ?? '',
      artistMid: r?.upper?.mid,
      duration: r.duration ?? 0,
      play: r?.cnt_info?.play
    }))
  return { videos, total: d?.info?.media_count ?? videos.length }
}

/* ---------------- 评论 ---------------- */

export interface CommentItem {
  rpid: number
  uname: string
  avatar: string
  content: string
  ctime: number
  like: number
}

export async function comments(aid: number, pn = 1): Promise<{ items: CommentItem[]; total: number }> {
  const d = await biliJson<any>(
    `https://api.bilibili.com/x/v2/reply?type=1&oid=${aid}&pn=${pn}&ps=20&sort=2`
  )
  const items: CommentItem[] = (d?.replies ?? []).map((r: any) => ({
    rpid: r.rpid,
    uname: r?.member?.uname ?? '',
    avatar: toHttps(r?.member?.avatar),
    content: stripTags(r?.content?.message),
    ctime: r.ctime,
    like: r.like
  }))
  return { items, total: d?.page?.count ?? items.length }
}

/* ---------------- 二维码登录 ---------------- */

/** B 站二维码有效期 180s（passport 接口口径） */
export const QR_TTL_SECONDS = 180

export interface QrGenerateResult {
  url: string
  key: string
  expiresIn: number
}

export async function qrGenerate(): Promise<QrGenerateResult> {
  const d = await biliJson<any>(
    'https://passport.bilibili.com/x/passport-login/web/qrcode/generate'
  )
  if (!d?.url || !d?.qrcode_key) throw new BiliError(-1, '二维码生成失败')
  return { url: d.url, key: d.qrcode_key, expiresIn: QR_TTL_SECONDS }
}

/** passport poll 的 data.code：0 成功 / 86101 未扫码 / 86090 已扫码待确认 / 86038 过期 */
const QR_MESSAGE: Record<number, string> = {
  0: '登录成功',
  86101: '等待扫码',
  86090: '已扫码，请在手机上确认',
  86038: '二维码已过期'
}

export interface QrPollResult {
  code: number
  ok: boolean
  expired: boolean
  message: string
  user?: UserState
}

export async function qrPoll(key: string): Promise<QrPollResult> {
  const d = await biliJson<any>(
    `https://passport.bilibili.com/x/passport-login/web/qrcode/poll?qrcode_key=${encodeURIComponent(key)}`
  )
  const code = Number(d?.code ?? 86101)
  const ok = code === 0
  if (ok) {
    await flushCookies()
    const user = await navState().catch(() => undefined)
    return { code, ok, expired: false, message: QR_MESSAGE[0], user }
  }
  return {
    code,
    ok: false,
    expired: code === 86038,
    message: QR_MESSAGE[code] ?? (d?.message ? String(d.message) : '未知状态')
  }
}

/** passport 的 POST 表单调用（登录类接口全部走这里） */
async function passportPost(path: string, body: Record<string, string>): Promise<any> {
  await pace()
  const res = await net.fetch(`https://passport.bilibili.com${path}`, {
    method: 'POST',
    headers: {
      'User-Agent': UA,
      Referer: 'https://passport.bilibili.com/login',
      Origin: 'https://passport.bilibili.com',
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams(body).toString()
  })
  return (await res.json()) as any
}

const LOGIN_MESSAGE: Record<number, string> = {
  '-629': '账号或密码错误',
  '-105': '触发风控，需要图形验证码',
  '-352': '风控校验失败，请稍后再试',
  '-400': '请求参数有误'
}

/** 登录结果：needCaptcha 时引导用户改用扫码或网页登录 */
export interface LoginResult {
  ok: boolean
  code: number
  message: string
  needCaptcha: boolean
  user?: UserState
}

function loginFailure(code: number, message?: string): LoginResult {
  const needCaptcha = code === -105 || code === -352 || code === -412
  return {
    ok: false,
    code,
    message: needCaptcha ? '需要图形验证码，请改用扫码或网页登录' : message || LOGIN_MESSAGE[code] || `登录失败（${code}）`,
    needCaptcha
  }
}

/** 账号密码登录；成功后 Cookie 落在默认 session，立刻 flush 并回读账号信息 */
export async function loginWithPassword(username: string, password: string): Promise<LoginResult> {
  try {
    const json = await passportPost('/x/passport-login/web/login', {
      username,
      password,
      keep: '0',
      source: 'main_web',
      go_url: 'https://www.bilibili.com',
      encrypt: '0'
    })
    const code = Number(json?.code ?? -1)
    if (code !== 0) return loginFailure(code, json?.message)
    // status=2 表示还需要短信/验证码二次校验
    if (Number(json?.data?.status ?? 0) === 2) {
      return { ok: false, code: -105, message: '该账号需要手机二次验证，请改用扫码登录', needCaptcha: true }
    }
    await flushCookies()
    const user = await navState().catch(() => undefined)
    if (!user?.isLogin) return loginFailure(-1, '登录未生效，请改用扫码登录')
    return { ok: true, code: 0, message: '登录成功', needCaptcha: false, user }
  } catch (err: any) {
    return loginFailure(-1, err?.message ?? String(err))
  }
}

/** 发送短信验证码（风控开启时会失败，需要 geetest，本应用引导去网页登录） */
export async function sendSmsCode(tel: string): Promise<{ ok: boolean; code: number; message: string; captchaKey?: string }> {
  try {
    const json = await passportPost('/x/passport-login/web/sms/send', {
      cid: '86',
      tel,
      source: 'main_web'
    })
    const code = Number(json?.code ?? -1)
    if (code !== 0) {
      const needCaptcha = code === -105 || code === -352 || code === -412
      return {
        ok: false,
        code,
        message: needCaptcha ? '发送验证码需要图形验证，请改用扫码或网页登录' : json?.message || LOGIN_MESSAGE[code] || '验证码发送失败'
      }
    }
    return { ok: true, code: 0, message: json?.data?.message || '验证码已发送', captchaKey: json?.data?.captcha_key }
  } catch (err: any) {
    return { ok: false, code: -1, message: err?.message ?? String(err) }
  }
}

/** 短信验证码登录 */
export async function loginWithSms(tel: string, code: string, captchaKey = ''): Promise<LoginResult> {
  try {
    const json = await passportPost('/x/passport-login/web/login/sms', {
      cid: '86',
      tel,
      code,
      source: 'main_web',
      captcha_key: captchaKey,
      go_url: 'https://www.bilibili.com'
    })
    const rc = Number(json?.code ?? -1)
    if (rc !== 0) return loginFailure(rc, json?.message)
    await flushCookies()
    const user = await navState().catch(() => undefined)
    if (!user?.isLogin) return loginFailure(-1, '登录未生效，请重新获取验证码')
    return { ok: true, code: 0, message: '登录成功', needCaptcha: false, user }
  } catch (err: any) {
    return loginFailure(-1, err?.message ?? String(err))
  }
}

export async function clearCookies(): Promise<void> {
  const ses = session.defaultSession
  try {
    const cookies = await ses.cookies.get({ domain: 'bilibili.com' })
    for (const c of cookies) {
      // cookies.get() 不带 url，自己按 domain/path 拼；Secure 与否对 remove 无影响
      const host = c.domain.startsWith('.') ? c.domain.slice(1) : c.domain
      await ses.cookies.remove(`https://${host}${c.path || '/'}`, c.name)
    }
  } catch (err) {
    // 兜底：整体清空默认 session 的 cookie 存储
    console.error('[cookies] remove failed, clearing storage:', err)
    await ses.clearStorageData({ storages: ['cookies'] })
  }
  await flushCookies()
  // 退出后重新走匿名设备 cookie 流程（buvid3 / bili_ticket 会被重新签发）
  anonCookieTried = false
  clearWbiKeys()
}
