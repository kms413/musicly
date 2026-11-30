#!/usr/bin/env node
/** CDP 冒烟测试：截图 + 检查渲染层 + 搜索 + 播放 + 歌词 */
import { readFileSync, writeFileSync } from 'node:fs'

const targets = JSON.parse(readFileSync('/tmp/cdp-targets.json', 'utf-8'))
const page = targets.find((t) => t.type === 'page' && t.url.includes('index.html')) ?? targets.find((t) => t.type === 'page')
if (!page) {
  console.error('未找到页面目标')
  process.exit(1)
}

const ws = new WebSocket(page.webSocketDebuggerUrl)
let seq = 0
const pending = new Map()

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
}

ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.id && pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id)
    pending.delete(m.id)
    m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result)
  }
})

const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'evaluate error')
  return r.result.value
}

ws.addEventListener('open', async () => {
  const results = []
  const check = (name, value) => {
    results.push({ name, value })
    console.log(`${value ? '✅' : '❌'} ${name}: ${JSON.stringify(value)}`)
  }
  try {
    await send('Page.enable')
    await new Promise((r) => setTimeout(r, 1200))

    check('preload API', await evalJs('!!window.bmf'))
    check('标题栏', await evalJs('document.querySelector(".app-name")?.textContent ?? null'))
    check('侧栏项数', await evalJs('document.querySelectorAll(".nav-item").length'))
    check('路由', await evalJs('location.hash'))

    // 搜索（真实 B 站 API）
    const searchCount = await evalJs('window.bmf.bili.search("周杰伦 晴天").then(r => r.videos.length).catch(e => "ERR:" + e.message)')
    check('搜索结果数', searchCount)

    // 解析音频流（取第一条真实搜索结果）
    const resolveInfo = await evalJs(
      `window.bmf.bili.search("周杰伦 晴天").then(r => {
        const v = r.videos[0]
        return window.bmf.bili.view({ bvid: v.bvid }).then(d =>
          window.bmf.player.resolve(d.aid, d.bvid, d.cid).then(a => ({
            title: d.title.slice(0, 30), bitrate: a.bandwidth, size: a.size, urlHost: new URL(a.url).host
          }))
        )
      }).catch(e => "ERR:" + e.message)`
    )
    check('音频解析', resolveInfo)

    // 歌词管道（CC字幕/弹幕/QQ 三级）
    const lyrics = await evalJs(
      `window.bmf.bili.search("周杰伦 晴天").then(r => window.bmf.bili.view({ bvid: r.videos[0].bvid })).then(d =>
        window.bmf.lyrics.get(d).then(l => ({ source: l.source, label: l.sourceLabel, lines: l.lines.length, first: l.lines[0]?.text?.slice(0, 24) }))
      ).catch(e => "ERR:" + e.message)`
    )
    check('歌词', lyrics)

    // 截图
    const shot = await send('Page.captureScreenshot', { format: 'png' })
    writeFileSync('/tmp/bmf-cdp.png', Buffer.from(shot.data, 'base64'))
    check('截图', true)

    ws.close()
    const failed = results.filter((r) => !r.value || (typeof r.value === 'string' && r.value.startsWith('ERR')))
    console.log(failed.length ? `\n❌ ${failed.length} 项失败` : '\n✅ 冒烟全部通过')
    process.exit(failed.length ? 1 : 0)
  } catch (err) {
    console.error('SMOKE FAIL:', err.message)
    process.exit(1)
  }
})

setTimeout(() => {
  console.error('超时')
  process.exit(2)
}, 45000)
