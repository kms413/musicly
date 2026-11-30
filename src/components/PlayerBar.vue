<script setup lang="ts">
import { computed } from 'vue'
import { FluereButton, FluereProgressRing, FluereSlider } from '@fluere-vue/ui'
import Icons from './Icons.vue'
import { usePlayer } from '../stores/player'
import { useLibrary } from '../stores/library'
import { fmtTime, proxyUrl } from '../types'

const player = usePlayer()
const library = useLibrary()
const track = computed(() => player.current)
const coverSrc = computed(() => (track.value?.cover ? proxyUrl(track.value.cover) : ''))

const repeatLabel = computed(() =>
  player.repeat === 'all' ? '列表循环' : player.repeat === 'one' ? '单曲循环' : '循环关闭'
)
const cycleRepeat = () => player.cycleRepeat()
const toggleMute = () => {
  player.muted = !player.muted
}
</script>

<template>
  <footer class="playerbar no-drag">
    <!-- 左：当前曲目 -->
    <div class="pb-track-wrap">
      <button class="pb-track" type="button" title="打开正在播放" @click="player.showNowPlaying = true">
        <span class="pb-cover" :class="{ 'is-playing': track && player.playing }">
          <img v-if="coverSrc" :src="coverSrc" alt="" />
          <Icons v-else name="music" :size="20" />
        </span>
        <span class="pb-meta">
          <span class="pb-title">{{ track?.title ?? '未在播放' }}</span>
          <span class="pb-artist">{{ track?.artist ?? 'Musicly' }}</span>
        </span>
      </button>
      <button
        v-if="track"
        type="button"
        class="pb-fav"
        :aria-label="library.isFav(track.aid) ? '取消收藏' : '收藏'"
        :title="library.isFav(track.aid) ? '取消收藏' : '收藏'"
        @click.stop="library.toggleFav(track)"
      >
        <Icons
          :name="library.isFav(track.aid) ? 'heart-filled' : 'heart'"
          :size="15"
          :class="{ 'fav-on': library.isFav(track.aid) }"
        />
      </button>
    </div>

    <!-- 中：传输控件 + 进度 -->
    <div class="pb-center">
      <div class="pb-controls">
        <FluereButton
          appearance="transparent"
          shape="circular"
          icon-only
          class="pb-btn pb-repeat"
          :class="{ 'is-off': player.repeat === 'off', 'is-one': player.repeat === 'one' }"
          :aria-label="repeatLabel"
          :title="repeatLabel"
          @click="cycleRepeat()"
        >
          <template #icon>
            <Icons :name="player.repeat === 'one' ? 'repeat-one' : 'repeat'" :size="16" />
          </template>
        </FluereButton>

        <FluereButton
          appearance="transparent"
          shape="circular"
          icon-only
          class="pb-btn"
          aria-label="上一首"
          title="上一首（Ctrl + ←）"
          :disabled="!player.queue.length"
          @click="player.prev()"
        >
          <template #icon><Icons name="skip-back" :size="17" /></template>
        </FluereButton>

        <FluereButton
          appearance="primary"
          shape="circular"
          icon-only
          class="pb-play"
          aria-label="播放/暂停"
          title="播放/暂停（空格）"
          :disabled="!track"
          @click="player.toggle()"
        >
          <template #icon>
            <FluereProgressRing v-if="player.resolving" size="small" />
            <Icons v-else :name="player.playing ? 'pause' : 'play'" :size="16" />
          </template>
        </FluereButton>

        <FluereButton
          appearance="transparent"
          shape="circular"
          icon-only
          class="pb-btn"
          aria-label="下一首"
          title="下一首（Ctrl + →）"
          :disabled="!player.queue.length"
          @click="player.next()"
        >
          <template #icon><Icons name="skip-forward" :size="17" /></template>
        </FluereButton>

        <span class="pb-sep" aria-hidden="true" />

        <span class="pb-time">{{ fmtTime(player.currentTime) }}</span>
        <FluereSlider
          class="pb-progress"
          :model-value="player.currentTime"
          :min="0"
          :max="player.duration || 1"
          :step="1"
          :disabled="!player.duration"
          aria-label="播放进度"
          @update:model-value="(v: number) => player.seek(v)"
        />
        <span class="pb-time pb-time--end">{{ fmtTime(player.duration) }}</span>
      </div>
    </div>

    <!-- 右：视图与音量 -->
    <div class="pb-tools">
      <FluereButton
        appearance="transparent"
        shape="circular"
        icon-only
        class="pb-btn"
        aria-label="歌词侧栏"
        title="歌词侧栏（L）"
        :class="{ 'is-on': player.dock === 'lyrics' }"
        @click="player.toggleDock('lyrics')"
      >
        <template #icon><Icons name="mic" :size="16" /></template>
      </FluereButton>
      <FluereButton
        appearance="transparent"
        shape="circular"
        icon-only
        class="pb-btn"
        :class="{ 'is-on': player.dock === 'queue' }"
        aria-label="播放队列"
        title="播放队列（Q）"
        @click="player.toggleDock('queue')"
      >
        <template #icon><Icons name="queue" :size="16" /></template>
      </FluereButton>
      <span class="pb-sep" aria-hidden="true" />
      <FluereButton
        appearance="transparent"
        shape="circular"
        icon-only
        class="pb-btn"
        :aria-label="player.muted ? '取消静音' : '静音'"
        :title="player.muted ? '取消静音' : '静音'"
        @click="toggleMute()"
      >
        <template #icon>
          <Icons :name="player.muted || player.volume === 0 ? 'volume-x' : 'volume'" :size="16" />
        </template>
      </FluereButton>
      <FluereSlider
        class="volume-slider"
        :model-value="player.muted ? 0 : player.volume"
        :min="0"
        :max="1"
        :step="0.01"
        aria-label="音量"
        @update:model-value="(v: number) => { player.volume = v; player.muted = false }"
      />
    </div>
  </footer>
</template>

<style scoped>
.playerbar {
  flex: none;
  height: var(--playerbar-h);
  padding: 0 16px 0 12px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(420px, 1.9fr) minmax(0, 1fr);
  align-items: center;
  gap: 14px;
  position: relative;
  z-index: 10;
  background: var(--bg-nav);
  border-top: 1px solid var(--stroke-hairline);
}

/* ---------- track block ---------- */
.pb-track-wrap {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.pb-track {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
  flex: 1;
  padding: 3px 8px 3px 3px;
  border-radius: var(--radius-md);
  text-align: start;
  transition: background-color var(--dur-normal) var(--curve-ease);
}
.pb-track:hover {
  background: var(--bg-subtle);
}
.pb-track:active {
  background: var(--bg-subtle-hover);
}

.pb-cover {
  position: relative;
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: var(--radius-sm);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-4);
  background: var(--bg-subtle);
  box-shadow: inset 0 0 0 1px var(--stroke-hairline);
  transition: box-shadow var(--dur-slow) var(--curve-ease);
}
.pb-cover.is-playing {
  box-shadow:
    inset 0 0 0 1px var(--accent-line),
    0 0 0 3px color-mix(in srgb, var(--accent-fill) 12%, transparent);
}
.pb-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pb-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}
.pb-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pb-artist {
  font-size: var(--fs-xs);
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pb-fav {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: var(--radius-sm);
  color: var(--text-3);
  transition:
    background-color var(--dur-normal) var(--curve-ease),
    color var(--dur-normal) var(--curve-ease);
}
.pb-fav:hover {
  background: var(--bg-subtle-hover);
  color: var(--text-1);
}
.pb-fav .fav-on {
  color: var(--accent-fg);
}

/* ---------- transport ---------- */
.pb-center {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-width: 0;
}

.pb-controls {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.pb-btn {
  color: var(--text-2);
  transition:
    color var(--dur-normal) var(--curve-ease),
    background-color var(--dur-normal) var(--curve-ease);
}
.pb-btn:hover:not(:disabled) {
  color: var(--text-1);
}
.pb-btn.is-off {
  color: var(--text-4);
}
.pb-btn.is-one {
  color: var(--accent-fg);
  background: var(--accent-soft);
}
.pb-btn.is-on {
  color: var(--accent-fg);
  background: var(--accent-soft);
}

.pb-play {
  margin-inline: 4px;
  box-shadow: 0 1px 3px var(--accent-glow);
  transition: box-shadow var(--dur-normal) var(--curve-ease);
}
.pb-play:hover:not(:disabled) {
  box-shadow: 0 2px 8px var(--accent-glow);
}

.pb-sep {
  width: 1px;
  height: 16px;
  margin-inline: 8px;
  background: var(--stroke-hairline);
  flex: none;
}

.pb-time {
  font-size: var(--fs-xs);
  color: var(--text-4);
  min-width: 34px;
  text-align: right;
  flex: none;
}
.pb-time--end {
  text-align: left;
}

.pb-progress {
  flex: 1;
  min-width: 80px;
}
/* Slider is 32px tall by default (WinUI SliderHorizontalHeight); a transport
   bar wants it tighter. Two ancestor classes beat the library's own rule. */
.playerbar .pb-progress :deep(.fui-slider) {
  height: 22px;
}

/* ---------- tools ---------- */
.pb-tools {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 2px;
  min-width: 0;
}

.volume-slider {
  width: 84px;
}
.playerbar .volume-slider :deep(.fui-slider) {
  height: 22px;
}

@media (max-width: 1180px) {
  .volume-slider {
    display: none;
  }
}
@media (max-width: 1040px) {
  .playerbar {
    grid-template-columns: minmax(0, 1fr) minmax(360px, 2fr) minmax(0, 0.7fr);
  }
}
</style>
