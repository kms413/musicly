import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { api } from '../api'
import { proxyUrl, type LyricsResult, type Track } from '../types'
import { useLibrary } from './library'
import { useSettings } from './settings'
import { useToasts } from './toasts'

const audio = new Audio()
audio.preload = 'auto'

export const usePlayer = defineStore('player', () => {
  const queue = ref<Track[]>([])
  const index = ref(-1)
  const playing = ref(false)
  const currentTime = ref(0)
  const duration = ref(0)
  const resolving = ref(false)
  const volume = ref(1)
  const muted = ref(false)
  const repeat = ref<'all' | 'one' | 'off'>('all')
  const showNowPlaying = ref(false)
  /** 右侧停靠区：队列 / 歌词 / 关闭（取代原来的浮动队列面板） */
  const dock = ref<'none' | 'queue' | 'lyrics'>('none')

  const lyrics = ref<LyricsResult | null>(null)
  const lyricsLoading = ref(false)

  const current = computed<Track | null>(() => queue.value[index.value] ?? null)
  const progress = computed(() => (duration.value > 0 ? currentTime.value / duration.value : 0))

  /* ---------- 当前歌词行（沉浸页与桌面浮窗共用） ---------- */

  const lyricLines = computed(() => lyrics.value?.lines ?? [])

  const activeLyricIndex = computed(() => {
    const t = currentTime.value
    const ls = lyricLines.value
    let lo = 0
    let hi = ls.length - 1
    let ans = -1
    while (lo <= hi) {
      const mid = (lo + hi) >> 1
      if (ls[mid].time <= t + 0.25) {
        ans = mid
        lo = mid + 1
      } else {
        hi = mid - 1
      }
    }
    return ans
  })

  const activeLyric = computed(() => lyricLines.value[activeLyricIndex.value] ?? null)
  const nextLyric = computed(() => lyricLines.value[activeLyricIndex.value + 1] ?? null)

  /** 桌面字幕浮窗：只在换行/换曲/播放态变化时推一次 IPC */
  let lastOverlayKey = ''
  watch(
    () => [activeLyricIndex.value, current.value?.aid ?? 0, playing.value] as const,
    () => {
      const key = `${activeLyricIndex.value}|${current.value?.aid ?? 0}|${playing.value}`
      if (key === lastOverlayKey) return
      lastOverlayKey = key
      api.overlay?.push({
        title: current.value?.title ?? '',
        artist: current.value?.artist ?? '',
        line: activeLyric.value?.text ?? '',
        next: nextLyric.value?.text ?? '',
        playing: playing.value
      })
    },
    { immediate: true }
  )

  const library = useLibrary()
  const settings = useSettings()
  const toasts = useToasts()

  function persistQueue(): void {
    void api.storage.set('queue', { tracks: queue.value, index: index.value })
    void api.storage.set('volume', { value: volume.value, muted: muted.value, repeat: repeat.value })
  }

  /* ---------- 播放核心 ---------- */

  async function ensureCid(track: Track): Promise<Track | null> {
    if (track.cid) return track
    try {
      const detail = await api.bili.view(
        track.bvid ? { bvid: track.bvid } : { aid: track.aid }
      )
      return { ...track, ...detail }
    } catch (err: any) {
      toasts.push(`无法解析视频信息：${err?.message ?? err}`, 'error')
      return null
    }
  }

  async function playAt(i: number): Promise<void> {
    const track = queue.value[i]
    if (!track) return
    index.value = i
    resolving.value = true
    lyrics.value = null
    try {
      const full = await ensureCid(track)
      if (!full) throw new Error('解析失败')
      queue.value[i] = full
      const audio_ = await api.player.resolve(full.aid, full.bvid, full.cid)
      audio.src = proxyUrl(audio_.url)
      await audio.play()
      loadLyrics(full)
      library.pushRecent(full)
      persistQueue()
    } catch (err: any) {
      toasts.push(`播放失败：${err?.message ?? err}`, 'error')
      playing.value = false
    } finally {
      resolving.value = false
    }
  }

  async function playNow(track: Track): Promise<void> {
    const i = queue.value.findIndex((t) => t.aid === track.aid)
    if (i >= 0) {
      if (i === index.value) {
        toggle()
        return
      }
      await playAt(i)
      return
    }
    queue.value.splice(index.value + 1, 0, { ...track })
    await playAt(index.value + 1)
  }

  function enqueue(tracks: Track | Track[]): void {
    for (const t of Array.isArray(tracks) ? tracks : [tracks]) {
      queue.value.push({ ...t })
    }
    toasts.push(`已加入队列（${Array.isArray(tracks) ? tracks.length : 1} 首）`, 'success')
    if (index.value < 0) void playAt(0)
  }

  function enqueueNext(track: Track): void {
    queue.value.splice(index.value + 1, 0, { ...track })
    toasts.push('将在当前歌曲后播放', 'success')
  }

  function removeFromQueue(i: number): void {
    if (i === index.value) return
    queue.value.splice(i, 1)
    if (i < index.value) index.value--
  }

  function playAll(tracks: Track[], start = 0): void {
    if (!tracks.length) return
    queue.value = tracks.map((t) => ({ ...t }))
    void playAt(start)
  }

  /** 循环模式循环切换：列表 → 单集 → 关闭 */
  function cycleRepeat(): void {
    repeat.value = repeat.value === 'all' ? 'one' : repeat.value === 'one' ? 'off' : 'all'
  }

  function toggleDock(kind: 'queue' | 'lyrics'): void {
    dock.value = dock.value === kind ? 'none' : kind
  }

  function closeDock(): void {
    dock.value = 'none'
  }

  function toggle(): void {
    if (!current.value) return
    if (audio.paused) void audio.play()
    else audio.pause()
  }

  function next(auto = false): void {
    if (!queue.value.length) return
    if (auto && repeat.value === 'one') {
      audio.currentTime = 0
      void audio.play()
      return
    }
    let i = index.value + 1
    if (i >= queue.value.length) {
      if (repeat.value === 'off' && auto) return
      i = 0
    }
    void playAt(i)
  }

  function prev(): void {
    if (!queue.value.length) return
    if (audio.currentTime > 4) {
      audio.currentTime = 0
      return
    }
    const i = index.value > 0 ? index.value - 1 : queue.value.length - 1
    void playAt(i)
  }

  function seek(t: number): void {
    if (Number.isFinite(t) && duration.value > 0) audio.currentTime = t
  }

  async function loadLyrics(track: Track): Promise<void> {
    lyricsLoading.value = true
    try {
      const prefer = settings.lyricSource || undefined
      lyrics.value = await api.lyrics.get(track, prefer)
    } catch {
      lyrics.value = null
    } finally {
      lyricsLoading.value = false
    }
  }

  async function reloadLyrics(source?: string): Promise<void> {
    if (current.value) await loadLyrics(current.value)
  }

  /* ---------- 初始化 ---------- */

  async function init(): Promise<void> {
    const saved = (await api.storage.get('queue', { tracks: [], index: -1 })) as {
      tracks: Track[]
      index: number
    }
    queue.value = saved.tracks ?? []
    index.value = saved.index ?? -1
    const vol = (await api.storage.get('volume', { value: 1, muted: false, repeat: 'all' })) as any
    volume.value = vol.value ?? 1
    muted.value = vol.muted ?? false
    repeat.value = vol.repeat ?? 'all'
    audio.volume = muted.value ? 0 : volume.value

    audio.addEventListener('timeupdate', () => (currentTime.value = audio.currentTime))
    audio.addEventListener('durationchange', () => (duration.value = audio.duration || 0))
    audio.addEventListener('play', () => (playing.value = true))
    audio.addEventListener('pause', () => (playing.value = false))
    audio.addEventListener('ended', () => next(true))
    audio.addEventListener('error', () => {
      if (audio.src && current.value) {
        toasts.push('音频加载失败，尝试播放下一首', 'error')
        next(true)
      }
    })

    watch([volume, muted], persistQueue)
    watch(repeat, persistQueue)
    watch(
      () => [volume.value, muted.value],
      () => {
        audio.volume = muted.value ? 0 : volume.value
      }
    )

    // 系统媒体集成（Electron Linux 上为 MPRIS：媒体键/锁屏）
    ;(window as any).__bmAudio = audio
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => toggle())
      navigator.mediaSession.setActionHandler('pause', () => toggle())
      navigator.mediaSession.setActionHandler('previoustrack', () => prev())
      navigator.mediaSession.setActionHandler('nexttrack', () => next())
    }
    watch(
      () => current.value,
      (t) => {
        if (!t || !('mediaSession' in navigator)) return
        navigator.mediaSession.metadata = new MediaMetadata({
          title: t.title,
          artist: t.artist,
          album: 'Musicly'
        })
        // 封面需转 data URL（MediaImage 不接受自定义协议）
        if (t.cover) {
          void api.bili.coverData(t.cover).then((dataUrl) => {
            if (dataUrl && current.value?.aid === t.aid) {
              navigator.mediaSession.metadata = new MediaMetadata({
                title: t.title,
                artist: t.artist,
                album: 'Musicly',
                artwork: [{ src: dataUrl, sizes: '512x512', type: 'image/jpeg' }]
              })
            }
          })
        }
      }
    )
    watch(playing, (p) => {
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = p ? 'playing' : 'paused'
    })
  }

  return {
    queue,
    index,
    playing,
    currentTime,
    duration,
    resolving,
    volume,
    muted,
    repeat,
    showNowPlaying,
    dock,
    lyrics,
    lyricsLoading,
    current,
    progress,
    activeLyricIndex,
    activeLyric,
    nextLyric,
    playAt,
    playNow,
    playAll,
    enqueue,
    enqueueNext,
    removeFromQueue,
    toggle,
    toggleDock,
    closeDock,
    cycleRepeat,
    next,
    prev,
    seek,
    reloadLyrics,
    init
  }
})
