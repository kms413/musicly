<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { FluereProgressRing, FluereToggleGroup, FluereToggleGroupItem } from '@fluere-vue/ui'
import Icons from './Icons.vue'
import { usePlayer } from '../stores/player'

const player = usePlayer()

const lines = computed(() => player.lyrics?.lines ?? [])

/* 当前行由 store 计算，沉浸页与桌面浮窗保持同一份逻辑 */
const activeIndex = computed(() => player.activeLyricIndex)

const container = ref<HTMLElement | null>(null)
const userHoldUntil = ref(0)
const autoScroll = ref(true)

const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

function onUserScroll(): void {
  autoScroll.value = false
  userHoldUntil.value = Date.now() + 3000
  window.setTimeout(() => {
    if (Date.now() >= userHoldUntil.value) autoScroll.value = true
  }, 3100)
}

watch(activeIndex, async (i) => {
  if (!autoScroll.value || i < 0 || !container.value) return
  await new Promise((r) => requestAnimationFrame(r))
  const el = container.value.querySelector(`[data-line="${i}"]`) as HTMLElement | null
  if (!el) return
  container.value.scrollTo({
    top: el.offsetTop - container.value.clientHeight / 2 + el.clientHeight / 2,
    behavior: reduceMotion ? 'auto' : 'smooth'
  })
})

function seekTo(i: number): void {
  player.seek(lines.value[i].time)
}
</script>

<template>
  <div class="lyric-wrap">
    <div class="lyric-head">
      <span class="lyric-source">
        <Icons name="mic" :size="13" />
        {{ player.lyricsLoading ? '歌词加载中' : player.lyrics?.sourceLabel ?? '暂无歌词' }}
      </span>
      <FluereToggleGroup
        class="lyric-source-switch"
        :model-value="player.lyrics?.source ?? ''"
        @update:model-value="(v: string) => v && player.reloadLyrics(v)"
      >
        <FluereToggleGroupItem value="subtitle">字幕</FluereToggleGroupItem>
        <FluereToggleGroupItem value="qq">QQ音乐</FluereToggleGroupItem>
        <FluereToggleGroupItem value="danmaku">弹幕</FluereToggleGroupItem>
      </FluereToggleGroup>
    </div>

    <div ref="container" class="lyric-scroll" @wheel.passive="onUserScroll">
      <div v-if="player.lyricsLoading" class="lyric-center">
        <FluereProgressRing size="small" />
      </div>

      <div v-else-if="!lines.length" class="lyric-center">
        <Icons name="music" :size="30" />
        <span class="lyric-empty-title">这首歌暂时没有可用歌词</span>
        <span class="lyric-empty-hint">支持 B站 CC/AI 字幕 · QQ音乐 LRC · 弹幕时间轴</span>
      </div>

      <template v-else>
        <div class="lyric-pad" aria-hidden="true" />
        <div
          v-for="(line, i) in lines"
          :key="i"
          class="lyric-line"
          :class="{ active: i === activeIndex, near: Math.abs(i - activeIndex) === 1 }"
          :data-line="i"
          role="button"
          tabindex="0"
          @click="seekTo(i)"
          @keydown.enter="seekTo(i)"
        >
          <span class="lyric-text">{{ line.text }}</span>
        </div>
        <div class="lyric-pad" aria-hidden="true" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.lyric-wrap {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
}

.lyric-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 6px 10px;
  flex: none;
}

.lyric-source {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-xs);
  color: var(--text-3);
  padding: 3px 9px 3px 7px;
  border-radius: var(--radius-pill);
  background: var(--bg-subtle);
  border: 1px solid var(--stroke-hairline);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lyric-source-switch {
  flex: none;
}

.lyric-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 6px;
  overscroll-behavior: contain;
  mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent);
  -webkit-mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent);
}

.lyric-pad {
  height: 32%;
}

.lyric-line {
  padding: 7px 12px;
  border-radius: var(--radius-md);
  cursor: pointer;
  transform-origin: 0 50%;
  transition:
    color var(--dur-gentle) var(--curve-ease),
    transform var(--dur-slow) var(--curve-decel),
    background-color var(--dur-normal) var(--curve-ease);
}
.lyric-line:hover {
  background: var(--bg-subtle);
}

.lyric-text {
  display: inline-block;
  font-size: 15px;
  line-height: 1.55;
  color: var(--text-4);
  transition: color var(--dur-gentle) var(--curve-ease);
}

.lyric-line.near .lyric-text {
  color: var(--text-3);
}

.lyric-line.active {
  transform: scale(1.055);
}
.lyric-line.active .lyric-text {
  color: var(--text-1);
  font-weight: 600;
}

.lyric-center {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-4);
  text-align: center;
}
.lyric-empty-title {
  font-size: var(--fs-sm);
  color: var(--text-3);
}
.lyric-empty-hint {
  font-size: var(--fs-xs);
  color: var(--text-4);
}
</style>
