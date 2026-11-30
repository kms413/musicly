<script setup lang="ts">
import { FluereButton } from '@fluere-vue/ui'
import Icons from './Icons.vue'
import { usePlayer } from '../stores/player'
import { useLibrary } from '../stores/library'
import { useToasts } from '../stores/toasts'
import { api } from '../api'
import { fmtTime, proxyUrl, type Track } from '../types'

const props = withDefaults(
  defineProps<{
    tracks: Track[]
    loading?: boolean
    removable?: boolean
    emptyText?: string
    startIndex?: number
  }>(),
  { loading: false, removable: false, emptyText: '这里空空如也', startIndex: 1 }
)

defineEmits<{ (e: 'remove', track: Track): void }>()

const player = usePlayer()
const library = useLibrary()
const toasts = useToasts()

async function download(track: Track): Promise<void> {
  try {
    toasts.push(`开始下载：${track.title}`, 'info')
    if (!track.cid) {
      const detail = await api.bili.view(track.bvid ? { bvid: track.bvid } : { aid: track.aid })
      track = { ...track, ...detail }
    }
    await api.download.start(track)
  } catch (err: any) {
    toasts.push(`下载失败：${err?.message ?? err}`, 'error')
  }
}

function cover(t: Track): string {
  return t.cover ? proxyUrl(t.cover) : ''
}

function isCurrent(t: Track): boolean {
  return player.current?.aid === t.aid
}
</script>

<template>
  <div class="tracklist">
    <div v-if="loading && !tracks.length" class="tl-loading">
      <div v-for="i in 8" :key="i" class="tl-skel">
        <div class="skeleton tl-skel-cover" />
        <div class="tl-skel-text">
          <div class="skeleton" style="width: 32%; height: 11px" />
          <div class="skeleton" style="width: 18%; height: 9px" />
        </div>
      </div>
    </div>

    <div v-else-if="!tracks.length" class="empty-hint">
      <Icons name="music" :size="26" />
      <span>{{ emptyText }}</span>
    </div>

    <div v-else class="tl-rows">
      <div
        v-for="(t, i) in tracks"
        :key="t.aid + '-' + i"
        class="tl-row"
        :class="{ current: isCurrent(t) }"
        @dblclick="player.playNow(t)"
      >
        <span class="tl-index">
          <span v-if="isCurrent(t) && player.playing" class="tl-eq" aria-label="正在播放">
            <i /><i /><i />
          </span>
          <span v-else>{{ startIndex + i }}</span>
        </span>

        <button class="tl-cover" type="button" :aria-label="`播放 ${t.title}`" @click="player.playNow(t)">
          <img v-if="cover(t)" :src="cover(t)" loading="lazy" decoding="async" alt="" />
          <Icons v-else name="music" :size="16" />
          <span class="tl-cover-veil">
            <Icons :name="isCurrent(t) && player.playing ? 'pause' : 'play'" :size="14" />
          </span>
        </button>

        <button class="tl-meta" type="button" @click="player.playNow(t)">
          <span class="tl-title">{{ t.title }}</span>
          <span class="tl-artist">{{ t.artist }}</span>
        </button>

        <span class="tl-duration">{{ fmtTime(t.duration) }}</span>

        <div class="tl-actions">
          <FluereButton
            appearance="transparent"
            icon-only
            size="small"
            :aria-label="library.isFav(t.aid) ? '取消收藏' : '收藏'"
            :title="library.isFav(t.aid) ? '取消收藏' : '收藏'"
            @click="library.toggleFav(t)"
          >
            <template #icon>
              <Icons
                :name="library.isFav(t.aid) ? 'heart-filled' : 'heart'"
                :size="14"
                :style="library.isFav(t.aid) ? 'color: var(--accent-fg)' : ''"
              />
            </template>
          </FluereButton>
          <FluereButton appearance="transparent" icon-only size="small" aria-label="下载音频" title="下载音频" @click="download(t)">
            <template #icon><Icons name="download" :size="14" /></template>
          </FluereButton>
          <FluereButton v-if="removable" appearance="transparent" icon-only size="small" aria-label="移除" title="移除" @click="$emit('remove', t)">
            <template #icon><Icons name="trash" :size="14" /></template>
          </FluereButton>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tracklist {
  width: 100%;
}

.tl-rows {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.tl-row {
  position: relative;
  display: grid;
  grid-template-columns: 34px 44px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 12px;
  padding: 6px 10px 6px 6px;
  border-radius: var(--radius-md);
  transition: background-color var(--dur-fast) var(--curve-ease);
}

/* selection marker: grows from the row's leading edge, no layout shift */
.tl-row::before {
  content: '';
  position: absolute;
  inset-inline-start: 0;
  inset-block-start: 50%;
  translate: 0 -50%;
  width: 2px;
  height: 0;
  border-radius: 1px;
  background: var(--accent-fill);
  transition: height var(--dur-gentle) var(--curve-decel);
}
.tl-row.current::before {
  height: 22px;
}

.tl-row:hover {
  background: var(--bg-subtle);
}
.tl-row.current {
  background: var(--accent-soft);
}
.tl-row.current:hover {
  background: var(--accent-soft-2);
}

.tl-index {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-4);
  font-size: var(--fs-xs);
  text-align: center;
}

.tl-eq {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 14px;
  padding-bottom: 2px;
}
.tl-eq i {
  width: 2px;
  height: 12px;
  border-radius: 1px;
  background: var(--accent-fg);
  transform-origin: 50% 100%;
  animation: tl-beat 1s var(--curve-ease) infinite;
}
.tl-eq i:nth-child(1) {
  animation-delay: -0.3s;
}
.tl-eq i:nth-child(2) {
  animation-delay: -0.1s;
}
.tl-eq i:nth-child(3) {
  animation-delay: -0.5s;
}
@keyframes tl-beat {
  0%,
  100% {
    transform: scaleY(0.3);
  }
  50% {
    transform: scaleY(1);
  }
}

.tl-cover {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--bg-subtle);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-4);
  flex: none;
  box-shadow: inset 0 0 0 1px var(--stroke-hairline);
}
.tl-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.tl-cover-veil {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  opacity: 0;
  transition: opacity var(--dur-fast) var(--curve-ease);
}
.tl-cover:hover .tl-cover-veil,
.tl-cover:focus-visible .tl-cover-veil {
  opacity: 1;
}

.tl-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  text-align: start;
}
.tl-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color var(--dur-normal) var(--curve-ease);
}
.tl-row.current .tl-title {
  color: var(--accent-fg);
  font-weight: 600;
}
.tl-artist {
  font-size: var(--fs-xs);
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tl-duration {
  color: var(--text-4);
  font-size: var(--fs-xs);
  padding-inline-end: 4px;
}

.tl-actions {
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity var(--dur-fast) var(--curve-ease);
}
.tl-row:hover .tl-actions,
.tl-row:focus-within .tl-actions,
.tl-row.current .tl-actions {
  opacity: 1;
}

/* skeleton rows mirror the real row geometry */
.tl-loading {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tl-skel {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 6px 10px 6px 6px;
}
.tl-skel-cover {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-sm);
  flex: none;
}
.tl-skel-text {
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex: 1;
}
</style>
