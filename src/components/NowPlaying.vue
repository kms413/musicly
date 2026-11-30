<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { FluereButton, FluereProgressRing, FluereSlider } from '@fluere-vue/ui'
import Icons from './Icons.vue'
import LyricPanel from './LyricPanel.vue'
import { usePlayer } from '../stores/player'
import { useLibrary } from '../stores/library'
import { fmtTime, proxyUrl } from '../types'
import { api } from '../api'

const player = usePlayer()
const library = useLibrary()
const track = computed(() => player.current)
const coverSrc = computed(() => (track.value?.cover ? proxyUrl(track.value.cover) : ''))

const repeatLabel = computed(() =>
  player.repeat === 'all' ? '列表循环' : player.repeat === 'one' ? '单曲循环' : '循环关闭'
)
const cycleRepeat = () => player.cycleRepeat()
const close = () => {
  player.showNowPlaying = false
}

/* 桌面字幕浮窗开关 */
const overlayOn = ref(false)
onMounted(async () => {
  const state = await api.overlay.state()
  overlayOn.value = state.enabled
})
async function toggleOverlay(): Promise<void> {
  const r = await api.overlay.setEnabled(!overlayOn.value)
  overlayOn.value = r.enabled
}
</script>

<template>
  <transition name="dialog" appear>
    <div v-if="player.showNowPlaying" class="np" @click.self="close">
      <div class="np-backdrop" aria-hidden="true">
        <img v-if="coverSrc" :src="coverSrc" alt="" />
      </div>
      <div class="np-scrim" aria-hidden="true" />

      <div class="np-content">
        <header class="np-top">
          <button type="button" class="np-circle-btn" aria-label="收起" title="收起（Esc）" @click="close">
            <Icons name="chevron-down" :size="18" />
          </button>

          <div class="np-top-info">
            <div class="np-kicker">正在播放</div>
            <div class="np-title">{{ track?.title ?? '未在播放' }}</div>
            <div class="np-artist">{{ track?.artist ?? 'Musicly' }}</div>
          </div>

          <FluereButton
            appearance="transparent"
            shape="circular"
            icon-only
            :class="{ 'np-tool-on': overlayOn }"
            aria-label="桌面字幕浮窗"
            title="桌面字幕浮窗"
            @click="toggleOverlay()"
          >
            <template #icon><Icons name="subtitles" :size="18" /></template>
          </FluereButton>

          <FluereButton
            v-if="track"
            appearance="transparent"
            shape="circular"
            icon-only
            :aria-label="library.isFav(track.aid) ? '取消收藏' : '收藏'"
            :title="library.isFav(track.aid) ? '取消收藏' : '收藏'"
            @click="library.toggleFav(track)"
          >
            <template #icon><Icons :name="library.isFav(track.aid) ? 'heart-filled' : 'heart'" :size="18" /></template>
          </FluereButton>
        </header>

        <div class="np-body">
          <div class="np-left">
            <div class="np-cover" :class="{ 'is-playing': player.playing }">
              <img v-if="coverSrc" :src="coverSrc" alt="" />
              <Icons v-else name="music" :size="64" />
            </div>
          </div>

          <div class="np-right">
            <LyricPanel />
          </div>
        </div>

        <footer class="np-controls">
          <div class="np-progress-row">
            <span class="np-time">{{ fmtTime(player.currentTime) }}</span>
            <FluereSlider
              class="np-progress"
              :model-value="player.currentTime"
              :min="0"
              :max="player.duration || 1"
              :step="1"
              :disabled="!player.duration"
              aria-label="播放进度"
              @update:model-value="(v: number) => player.seek(v)"
            />
            <span class="np-time np-time--end">{{ fmtTime(player.duration) }}</span>
          </div>

          <div class="np-buttons">
            <div class="np-buttons-side">
              <FluereButton
                appearance="transparent"
                shape="circular"
                icon-only
                class="np-btn"
                :class="{ 'is-off': player.repeat === 'off' }"
                :aria-label="repeatLabel"
                :title="repeatLabel"
                @click="cycleRepeat()"
              >
                <template #icon><Icons :name="player.repeat === 'one' ? 'repeat-one' : 'repeat'" :size="18" /></template>
              </FluereButton>
            </div>

            <div class="np-buttons-main">
              <FluereButton appearance="transparent" shape="circular" icon-only class="np-skip" aria-label="上一首" title="上一首" @click="player.prev()">
                <template #icon><Icons name="skip-back" :size="22" /></template>
              </FluereButton>
              <FluereButton appearance="primary" shape="circular" icon-only class="np-play" aria-label="播放/暂停" title="播放/暂停（空格）" @click="player.toggle()">
                <template #icon>
                  <FluereProgressRing v-if="player.resolving" size="small" />
                  <Icons v-else :name="player.playing ? 'pause' : 'play'" :size="20" />
                </template>
              </FluereButton>
              <FluereButton appearance="transparent" shape="circular" icon-only class="np-skip" aria-label="下一首" title="下一首" @click="player.next()">
                <template #icon><Icons name="skip-forward" :size="22" /></template>
              </FluereButton>
            </div>

            <div class="np-buttons-side np-buttons-side--end">
              <FluereButton
                appearance="transparent"
                shape="circular"
                icon-only
                class="np-btn"
                :class="{ 'is-on': player.dock === 'queue' }"
                aria-label="播放队列"
                title="播放队列"
                @click="player.toggleDock('queue')"
              >
                <template #icon><Icons name="queue" :size="18" /></template>
              </FluereButton>
            </div>
          </div>
        </footer>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.np {
  position: absolute;
  inset: 0;
  z-index: 50;
  overflow: hidden;
  /* the immersive view is always dark: every light-dark() token below flips */
  color-scheme: dark;
  display: flex;
  flex-direction: column;
}

.np-backdrop {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.np-backdrop img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: blur(72px) saturate(1.7) brightness(0.5);
  transform: scale(1.22);
  transition: transform 1200ms var(--curve-ease);
}

.np-scrim {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(120% 80% at 20% 0%, rgba(18, 26, 38, 0.35), rgba(6, 8, 12, 0.86) 70%),
    linear-gradient(180deg, rgba(6, 8, 12, 0.42), rgba(6, 8, 12, 0.9));
}

.np-content {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 16px 32px 20px;
  color: #fff;
}

/* ---------- top ---------- */
.np-top {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: none;
}

.np-circle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--radius-pill);
  color: rgba(255, 255, 255, 0.86);
  background: rgba(255, 255, 255, 0.08);
  transition:
    background-color var(--dur-normal) var(--curve-ease),
    color var(--dur-normal) var(--curve-ease);
}
.np-circle-btn:hover {
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

.np-top-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.np-kicker {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.42);
}
.np-title {
  font-family: var(--font-display);
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.np-artist {
  font-size: var(--fs-xs);
  color: rgba(255, 255, 255, 0.6);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ---------- body ---------- */
.np-body {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  gap: clamp(28px, 4vw, 64px);
  padding: 16px 8px;
}

.np-left {
  flex: none;
  display: flex;
  justify-content: flex-end;
  width: clamp(240px, 46%, 420px);
}

.np-cover {
  width: min(34vh, 360px);
  height: min(34vh, 360px);
  border-radius: var(--radius-lg);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.35);
  background: rgba(255, 255, 255, 0.06);
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.55),
    inset 0 0 0 1px rgba(255, 255, 255, 0.12);
  transition: box-shadow var(--dur-slow) var(--curve-ease);
}
.np-cover.is-playing {
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.55),
    inset 0 0 0 1px rgba(255, 255, 255, 0.16),
    0 0 0 4px color-mix(in srgb, var(--accent-fill) 22%, transparent);
}
.np-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.np-right {
  flex: 1;
  min-width: 0;
  height: 100%;
  max-width: 660px;
}

/* ---------- controls ---------- */
.np-controls {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 6px;
}

.np-progress-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.np-time {
  font-size: var(--fs-xs);
  color: rgba(255, 255, 255, 0.62);
  min-width: 38px;
  text-align: right;
}
.np-time--end {
  text-align: left;
}
.np-progress {
  flex: 1;
}
.np-progress-row .np-progress :deep(.fui-slider) {
  height: 24px;
}

.np-buttons {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
}
.np-buttons-side {
  display: flex;
  gap: 4px;
}
.np-buttons-side--end {
  justify-content: flex-end;
}
.np-buttons-main {
  display: flex;
  align-items: center;
  gap: 10px;
}
.np-btn {
  color: rgba(255, 255, 255, 0.72);
}
.np-btn:hover:not(:disabled) {
  color: #fff;
}
.np-btn.is-off {
  color: rgba(255, 255, 255, 0.38);
}
.np-tool-on {
  color: var(--accent-fg);
  background: rgba(255, 255, 255, 0.14);
}

.np-btn.is-on {
  color: #fff;
  background: rgba(255, 255, 255, 0.14);
}
.np-skip {
  color: rgba(255, 255, 255, 0.88);
}
.np-play {
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
}

/* ---------- open / close ---------- */
.dialog-enter-active {
  transition: opacity var(--dur-slow) var(--curve-ease);
}
.dialog-enter-active .np-content,
.dialog-enter-active .np-cover {
  transition:
    opacity var(--dur-slow) var(--curve-decel),
    transform var(--dur-slow) var(--curve-decel);
}
.dialog-enter-active .np-backdrop img {
  transition: transform 1400ms var(--curve-decel);
}

.dialog-leave-active {
  transition: opacity var(--dur-normal) var(--curve-accel);
}
.dialog-leave-active .np-content {
  transition:
    opacity var(--dur-fast) var(--curve-accel),
    transform var(--dur-fast) var(--curve-accel);
}

.dialog-enter-from {
  opacity: 0;
}
.dialog-enter-from .np-content {
  opacity: 0;
  transform: translateY(10px);
}
.dialog-enter-from .np-cover {
  transform: scale(0.965);
}
.dialog-enter-from .np-backdrop img {
  transform: scale(1.3);
}
.dialog-leave-to {
  opacity: 0;
}
.dialog-leave-to .np-content {
  opacity: 0;
  transform: translateY(6px);
}
</style>
