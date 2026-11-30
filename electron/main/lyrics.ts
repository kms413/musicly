/**
 * 三级歌词管道：
 *  1. subtitle — B 站 CC/AI 字幕（时间轴最准）
 *  2. danmaku  — 弹幕时间轴（全覆盖兜底）
 *  3. qq       — QQ 音乐 LRC（有正式歌词时最佳）
 * 支持指定来源与默认优先级顺序。
 */
import { net } from 'electron'
import {
  BiliError,
  danmakuLines,
  fetchSubtitleBody,
  listSubtitles,
  UA,
  type LyricsResult,
  type TrackMeta
} from './bilibili'

export type LyricSource = 'subtitle' | 'danmaku' | 'qq'

const SOURCE_LABEL: Record<LyricSource, string> = {
  subtitle: 'B站字幕',
  danmaku: '弹幕歌词',
  qq: 'QQ音乐'
}

/** 清洗标题：去掉【】《》中的标签、括号注释、常见噪声词，便于第三方歌词匹配 */
export function cleanTitle(title: string): string {
  let t = title
  t = t.replace(/【[^】]*】/g, ' ')
  t = t.replace(/《[^》]*》/g, (m) => m.slice(1, -1)) // 保留书名号内的歌名
  t = t.replace(/[（(【\[][^）)】\]]*[MVmv4K8k高清翻唱|混音纯音乐]{1,}[）)】\]]/g, ' ')
  t = t.replace(/【|\】|\[|\]|（|）|\(|\)|《|》/g, ' ')
  t = t.replace(/(官方|完整版|高清|无损|4K|60帧|MV|纯音乐|Live|现场|翻唱|-cover-|-cover|弹唱|伴奏|歌词版)/gi, ' ')
  t = t.replace(/\s*[-–|]\s*[^\s-]{2,12}\s*$/u, ' ') // 去尾部的 "- UP主名"
  return t.replace(/\s+/g, ' ').trim()
}

function parseLrc(text: string): { time: number; text: string }[] {
  const lines: { time: number; text: string }[] = []
  const re = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g
  for (const raw of text.split(/\r?\n/)) {
    const content = raw.replace(re, '').trim()
    let m: RegExpExecArray | null
    re.lastIndex = 0
    while ((m = re.exec(raw))) {
      const time = Number(m[1]) * 60 + Number(m[2]) + Number(m[3] ?? 0) / 10 ** m[3].length
      if (content) lines.push({ time, text: content })
    }
  }
  return lines.sort((a, b) => a.time - b.time)
}

/** 从脏标题里挖出可用于检索的歌名候选：书名号 > 引号 > 清洗结果 > 歌手+清洗结果 */
export function titleCandidates(title: string, artist = ''): string[] {
  const out: string[] = []
  const push = (raw: string) => {
    const t = raw.replace(/\s+/g, ' ').trim()
    if (t && t.length >= 2 && t.length <= 48 && !out.includes(t)) out.push(t)
  }
  const book = title.match(/《([^》]{1,30})》/)?.[1]
  if (book) push(book)
  const quote = title.match(/[「『“"]([^」』”"]{1,30})[」』”"]/)?.[1]
  if (quote) push(quote)
  const cleaned = cleanTitle(title)
  push(cleaned)
  if (artist) push(`${artist} ${book ?? cleaned}`)
  return out
}

/* ---------------- QQ 音乐 LRC（oiapi.net 公共接口） ---------------- */

function extractLrcString(payload: unknown): string {
  // 容错地在任意 JSON 结构里找第一个像 LRC 的字符串
  const seen = new Set<unknown>()
  const stack = [payload]
  while (stack.length) {
    const cur = stack.pop()
    if (cur == null || typeof cur === 'number' || seen.has(cur)) continue
    seen.add(cur)
    if (typeof cur === 'string') {
      if (/\[\d{1,2}:\d{1,2}/.test(cur)) return cur
      continue
    }
    if (Array.isArray(cur)) stack.push(...cur)
    else if (typeof cur === 'object') stack.push(...Object.values(cur as Record<string, unknown>))
  }
  return ''
}

function normText(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

/** 包含匹配优先（短歌名 vs 长视频标题），退化到 bigram 相似度 */
function matchScore(candidate: string, reference: string): number {
  const c = normText(candidate)
  const r = normText(reference)
  if (!c || !r) return 0
  if (c === r) return 1
  if (r.includes(c) || c.includes(r)) return 0.92
  let shared = 0
  const set = new Set<string>()
  for (let i = 0; i < r.length - 1; i++) set.add(r.slice(i, i + 2))
  for (let i = 0; i < c.length - 1; i++) if (set.has(c.slice(i, i + 2))) shared++
  return shared / Math.max(1, (c.length + r.length) / 2 - 1)
}

/** QQ 音乐官方接口：搜索返回 songmid，再用 songmid 取 LRC（nobase64=1 直接给明文） */
async function qqSearch(keyword: string): Promise<any[]> {
  const url =
    'https://c.y.qq.com/soso/fcgi-bin/client_search_cp?format=json&n=10&cr=1&t=0&g_tk=5381' +
    '&inCharset=utf8&outCharset=utf-8&w=' +
    encodeURIComponent(keyword)
  const res = await net.fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://y.qq.com/' } })
  if (!res.ok) throw new BiliError(res.status, `QQ音乐搜索 HTTP ${res.status}`)
  const json = (await res.json()) as any
  return json?.data?.song?.list ?? []
}

async function qqLyricByMid(songmid: string): Promise<string> {
  const url =
    'https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?format=json&nobase64=1&g_tk=5381' +
    '&inCharset=utf8&outCharset=utf-8&songmid=' +
    encodeURIComponent(songmid)
  const res = await net.fetch(url, { headers: { 'User-Agent': UA, Referer: 'https://y.qq.com/' } })
  if (!res.ok) throw new BiliError(res.status, `QQ音乐歌词 HTTP ${res.status}`)
  const json = (await res.json()) as any
  return String(json?.lyric ?? '')
}

async function qqLyrics(meta: TrackMeta): Promise<{ lines: ReturnType<typeof parseLrc>; score: number } | null> {
  for (const kw of titleCandidates(meta.title, meta.artist)) {
    try {
      const list = await qqSearch(kw)
      if (!list.length) continue
      let best: any = null
      let bestScore = 0
      for (const item of list) {
        const name = String(item?.songname ?? item?.name ?? '')
        const singers = Array.isArray(item?.singer)
          ? item.singer.map((x: any) => x?.name ?? '').join(' ')
          : String(item?.singer ?? '')
        const score = matchScore(name, kw) * 0.75 + matchScore(singers, meta.artist || kw) * 0.25
        if (score > bestScore) {
          bestScore = score
          best = item
        }
      }
      if (!best || bestScore < 0.5 || !best.songmid) continue
      const lrc = await qqLyricByMid(String(best.songmid))
      const lines = parseLrc(lrc)
      if (lines.length) return { lines, score: bestScore }
    } catch (err: any) {
      console.error(`[qq-lyrics] 候选 "${kw}" 失败:`, err?.message ?? err)
    }
  }
  console.error(`[qq-lyrics] 未匹配到歌词：标题="${meta.title.slice(0, 40)}"`)
  return null
}

/* ---------------- 管道 ---------------- */

async function fromSubtitle(meta: TrackMeta): Promise<LyricsResult | null> {
  try {
    const subs = await listSubtitles(meta.aid, meta.cid)
    if (!subs.length) return null
    // 优先非 AI 中文字幕，其次任意中文，再其次 AI 字幕，最后第一条
    const pick =
      subs.find((s) => !s.ai && /zh|han/i.test(s.lan)) ??
      subs.find((s) => /zh|han/i.test(s.lan)) ??
      subs.find((s) => s.ai) ??
      subs[0]
    const lines = await fetchSubtitleBody(pick.url)
    if (!lines.length) return null
    return { source: 'subtitle', sourceLabel: `B站字幕·${pick.lanDoc}`, lines }
  } catch (err) {
    console.error('[lyrics:subtitle]', err?.message ?? err)
    return null
  }
}

async function fromDanmaku(meta: TrackMeta): Promise<LyricsResult | null> {
  try {
    const lines = await danmakuLines(meta.cid)
    if (!lines.length) return null
    return { source: 'danmaku', sourceLabel: '弹幕歌词', lines }
  } catch (err) {
    console.error('[lyrics:danmaku]', err?.message ?? err)
    return null
  }
}

async function fromQq(meta: TrackMeta): Promise<LyricsResult | null> {
  const r = await qqLyrics(meta)
  if (!r) return null
  return { source: 'qq', sourceLabel: 'QQ音乐 LRC', lines: r.lines }
}

export async function getLyrics(meta: TrackMeta, preferred?: LyricSource): Promise<LyricsResult> {
  const fetchers: Record<LyricSource, () => Promise<LyricsResult | null>> = {
    subtitle: () => fromSubtitle(meta),
    danmaku: () => fromDanmaku(meta),
    qq: () => fromQq(meta)
  }
  if (preferred) {
    const hit = await fetchers[preferred]()
    if (hit) return hit
  }
  for (const src of ['subtitle', 'qq', 'danmaku'] as LyricSource[]) {
    const hit = await fetchers[src]()
    if (hit) return hit
  }
  return { source: 'danmaku', sourceLabel: '暂无歌词', lines: [] }
}
