/**
 * WBI 签名（公共算法，参考 bilibili-API-collect 社区文档实现）
 * 对 img_key + sub_key 按 mixinKeyEncTab 重排取前 32 位得到 mixinKey，
 * 请求参数附加 wts 后按键排序、URL 编码，md5(query + mixinKey) 即 w_rid。
 */
import { createHash } from 'node:crypto'

const MIXIN_KEY_ENC_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
  33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40,
  61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11,
  36, 20, 34, 44, 52
]

interface WbiKeys {
  imgKey: string
  subKey: string
  fetchedAt: number
}

let cache: WbiKeys | null = null

export function setWbiKeys(imgKey: string, subKey: string): void {
  cache = { imgKey, subKey, fetchedAt: Date.now() }
}

export function clearWbiKeys(): void {
  cache = null
}

export function getCachedWbiKeys(): WbiKeys | null {
  if (cache && Date.now() - cache.fetchedAt < 6 * 60 * 60 * 1000) return cache
  return cache
}

export function getMixinKey(imgKey: string, subKey: string): string {
  const raw = imgKey + subKey
  return MIXIN_KEY_ENC_TAB.map((i) => raw[i] ?? '').join('').slice(0, 32)
}

/** 参数值编码：encodeURIComponent 后移除 !'()* */
function enc(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
}

/** 为参数对象生成 WBI 签名，返回可直接拼接 query 的键值对（含 wts 与 w_rid） */
export function signWbi(params: Record<string, unknown>, mixinKey: string): Record<string, string> {
  const all: Record<string, string> = {}
  for (const [k, v] of Object.entries(params)) {
    all[k] = v == null ? '' : String(v)
  }
  all.wts = String(Math.floor(Date.now() / 1000))
  const keys = Object.keys(all).sort()
  const query = keys.map((k) => `${enc(k)}=${enc(all[k])}`).join('&')
  const wRid = createHash('md5').update(query + mixinKey).digest('hex')
  const signed: Record<string, string> = {}
  for (const k of keys) signed[k] = all[k]
  signed.w_rid = wRid
  return signed
}
