<script setup lang="ts">
import { computed } from 'vue'
import Icons from './Icons.vue'
import { usePlayer } from '../stores/player'
import { fmtTime, proxyUrl, type Track } from '../types'

const props = defineProps<{ track: Track; rank?: number }>()

const player = usePlayer()

const isCurrent = computed(() => player.current?.aid === props.track.aid)
const isPlaying = computed(() => isCurrent.value && player.playing)

function play(): void {
  player.playNow(props.track)
}

function onError(e: Event): void {
  ;(e.target as HTMLImageElement).style.visibility = 'hidden'
}
</script>

<template>
  <div class="media-card" :class="{ 'is-current': isCurrent }" @dblclick="play">
    <div class="mc-cover" role="button" tabindex="0" :aria-label="`播放 ${track.title}`" @click="play" @keydown.enter="play">
      <img v-if="track.cover" :src="proxyUrl(track.cover)" loading="lazy" decoding="async" alt="" @error="onError" />
      <Icons v-else name="music" :size="32" class="mc-ghost" />

      <span v-if="track.duration" class="mc-duration">{{ fmtTime(track.duration) }}</span>

      <span v-if="rank" class="mc-rank" :class="{ 'is-top': rank <= 3 }">{{ rank }}</span>

      <span v-if="isPlaying" class="mc-eq" aria-hidden="true">
        <i /><i /><i />
      </span>
      <span v-else class="mc-play" aria-hidden="true">
        <Icons name="play" :size="14" />
      </span>
    </div>

    <div class="mc-text">
      <div class="mc-title" :title="track.title">{{ track.title }}</div>
      <div class="mc-artist" :title="track.artist">{{ track.artist }}</div>
    </div>
  </div>
</template>

<style scoped>
.media-card {
  width: 168px;
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.mc-cover {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--bg-subtle);
  color: var(--text-4);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: inset 0 0 0 1px var(--stroke-hairline);
  transition:
    box-shadow var(--dur-gentle) var(--curve-ease),
    background-color var(--dur-gentle) var(--curve-ease);
}
.media-card:hover .mc-cover {
  box-shadow:
    inset 0 0 0 1px var(--stroke-strong),
    var(--shadow-8);
}
.media-card.is-current .mc-cover {
  box-shadow:
    inset 0 0 0 2px var(--accent-line),
    var(--shadow-2);
}

.mc-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform var(--dur-slow) var(--curve-standard);
}
.media-card:hover .mc-cover img {
  transform: scale(1.045);
}

/* bottom scrim so the play affordance always has contrast */
.mc-cover::after {
  content: '';
  position: absolute;
  inset: auto 0 0 0;
  height: 58%;
  background: linear-gradient(to top, rgba(0, 0, 0, 0.55), transparent);
  opacity: 0;
  transition: opacity var(--dur-gentle) var(--curve-ease);
  pointer-events: none;
}
.media-card:hover .mc-cover::after {
  opacity: 1;
}

.mc-ghost {
  opacity: 0.55;
}

.mc-duration {
  position: absolute;
  top: 6px;
  right: 6px;
  padding: 1px 5px;
  border-radius: var(--radius-sm);
  background: rgba(0, 0, 0, 0.58);
  backdrop-filter: blur(8px);
  color: #fff;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

/* rank is real data (B站 chart position), so it earns a plate on the art */
.mc-rank {
  position: absolute;
  top: 6px;
  left: 6px;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(8px);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.mc-rank.is-top {
  background: var(--accent-fill);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}

.mc-play,
.mc-eq {
  position: absolute;
  right: 8px;
  bottom: 8px;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-pill);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: var(--accent-fill);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
}

.mc-play {
  opacity: 0;
  transform: scale(0.88);
  transition:
    opacity var(--dur-fast) var(--curve-ease),
    transform var(--dur-gentle) var(--curve-decel);
}
.mc-play :deep(svg) {
  transform: translateX(1px); /* optical centring of the play triangle */
}
.media-card:hover .mc-play {
  opacity: 1;
  transform: scale(1);
}

/* playing: three bars beat in place (transform only, no relayout) */
.mc-eq {
  gap: 2px;
  align-items: flex-end;
  padding-bottom: 9px;
}
.mc-eq i {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: #fff;
  transform-origin: 50% 100%;
  animation: mc-beat 1s var(--curve-ease) infinite;
}
.mc-eq i:nth-child(1) {
  animation-delay: -0.32s;
}
.mc-eq i:nth-child(2) {
  animation-delay: -0.12s;
}
.mc-eq i:nth-child(3) {
  animation-delay: -0.5s;
}
@keyframes mc-beat {
  0%,
  100% {
    transform: scaleY(0.35);
  }
  50% {
    transform: scaleY(1);
  }
}

.mc-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.mc-title {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text-1);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.media-card.is-current .mc-title {
  color: var(--accent-fg);
}

.mc-artist {
  font-size: var(--fs-xs);
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
