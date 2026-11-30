<script setup lang="ts">
import { computed } from 'vue'
import Icons from './Icons.vue'
import LyricPanel from './LyricPanel.vue'
import { usePlayer } from '../stores/player'
import { fmtTime, proxyUrl } from '../types'

const player = usePlayer()

const tab = computed(() => (player.dock === 'lyrics' ? 'lyrics' : 'queue'))
const repeatLabel = computed(() =>
  player.repeat === 'all' ? '列表循环' : player.repeat === 'one' ? '单集循环' : '不循环'
)

function close(): void {
  player.closeDock()
}
</script>

<template>
  <aside class="dock" :class="`dock--${tab}`" aria-label="播放侧栏">
    <header class="dock-head">
      <div class="dock-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="dock-tab"
          :class="{ active: tab === 'queue' }"
          :aria-selected="tab === 'queue'"
          @click="player.dock = 'queue'"
        >
          队列
          <span class="dock-badge">{{ player.queue.length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="dock-tab"
          :class="{ active: tab === 'lyrics' }"
          :aria-selected="tab === 'lyrics'"
          @click="player.dock = 'lyrics'"
        >
          歌词
        </button>
      </div>
      <button type="button" class="dock-close" aria-label="收起侧栏" title="收起（Esc）" @click="close()">
        <Icons name="x" :size="14" />
      </button>
    </header>

    <template v-if="tab === 'queue'">
      <div class="dock-rev">
        <button
          type="button"
          class="dock-mode"
          :class="{ 'is-off': player.repeat === 'off' }"
          :title="`循环方式：${repeatLabel}（点击切换）`"
          @click="player.cycleRepeat()"
        >
          <Icons :name="player.repeat === 'one' ? 'repeat-one' : 'repeat'" :size="13" />
          {{ repeatLabel }}
        </button>
      </div>

      <div class="dock-list">
        <button
          v-for="(t, i) in player.queue"
          :key="t.aid + '-' + i"
          type="button"
          class="dock-row"
          :class="{ current: i === player.index }"
          @click="player.playAt(i)"
        >
          <span class="dock-cover">
            <img v-if="t.cover" :src="proxyUrl(t.cover)" loading="lazy" decoding="async" alt="" />
            <Icons v-else name="music" :size="13" />
            <span v-if="i === player.index" class="dock-eq"><i /><i /><i /></span>
          </span>
          <span class="dock-meta">
            <span class="dock-title">{{ t.title }}</span>
            <span class="dock-artist">{{ t.artist }}</span>
          </span>
          <span class="dock-time">{{ fmtTime(t.duration) }}</span>
          <span
            v-if="i !== player.index"
            class="dock-remove"
            role="button"
            tabindex="0"
            aria-label="移出队列"
            @click.stop="player.removeFromQueue(i)"
            @keydown.enter.stop.prevent="player.removeFromQueue(i)"
          >
            <Icons name="x" :size="11" />
          </span>
        </button>

        <div v-if="!player.queue.length" class="empty-hint">
          <Icons name="queue" :size="24" />
          <span>队列为空，去发现页挑一首</span>
        </div>
      </div>
    </template>

    <div v-else class="dock-lyrics">
      <LyricPanel />
    </div>
  </aside>
</template>

<style scoped>
.dock {
  flex: none;
  width: 320px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--bg-nav);
  border-inline-start: 1px solid var(--stroke-hairline);
}

.dock-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 8px 6px 10px;
  flex: none;
}
.dock-tabs {
  display: flex;
  gap: 2px;
  flex: 1;
}
.dock-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  color: var(--text-3);
  transition: background-color var(--dur-fast) var(--curve-ease), color var(--dur-fast) var(--curve-ease);
}
.dock-tab:hover {
  background: var(--bg-subtle);
  color: var(--text-1);
}
.dock-tab.active {
  background: var(--accent-soft);
  color: var(--accent-fg);
  font-weight: 600;
}
.dock-badge {
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
  opacity: 0.75;
}
.dock-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: var(--radius-sm);
  color: var(--text-4);
  transition: background-color var(--dur-fast) var(--curve-ease), color var(--dur-fast) var(--curve-ease);
}
.dock-close:hover {
  background: var(--bg-subtle-hover);
  color: var(--text-1);
}

.dock-rev {
  padding: 0 10px 6px;
  flex: none;
}
.dock-mode {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  color: var(--accent-fg);
  background: var(--accent-soft);
}
.dock-mode.is-off {
  color: var(--text-4);
  background: var(--bg-subtle);
}

.dock-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 6px 8px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.dock-row {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 5px 6px;
  border-radius: var(--radius-sm);
  text-align: start;
  transition: background-color var(--dur-fast) var(--curve-ease);
}
.dock-row:hover {
  background: var(--bg-subtle);
}
.dock-row.current {
  background: var(--accent-soft);
}

.dock-cover {
  position: relative;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--bg-subtle);
  color: var(--text-4);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: inset 0 0 0 1px var(--stroke-hairline);
}
.dock-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.dock-eq {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 2px;
  padding-bottom: 7px;
}
.dock-eq i {
  width: 2px;
  height: 11px;
  border-radius: 1px;
  background: #fff;
  transform-origin: 50% 100%;
  animation: dock-beat 1s var(--curve-ease) infinite;
}
.dock-eq i:nth-child(1) {
  animation-delay: -0.3s;
}
.dock-eq i:nth-child(2) {
  animation-delay: -0.1s;
}
.dock-eq i:nth-child(3) {
  animation-delay: -0.5s;
}
@keyframes dock-beat {
  0%,
  100% {
    transform: scaleY(0.3);
  }
  50% {
    transform: scaleY(1);
  }
}

.dock-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.dock-title {
  font-size: 12.5px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dock-row.current .dock-title {
  color: var(--accent-fg);
  font-weight: 600;
}
.dock-artist {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dock-time {
  font-size: 11px;
  color: var(--text-4);
  font-variant-numeric: tabular-nums;
}
.dock-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: var(--radius-sm);
  color: var(--text-4);
  opacity: 0;
  cursor: pointer;
}
.dock-row:hover .dock-remove {
  opacity: 1;
}
.dock-remove:hover {
  background: var(--bg-subtle-hover);
  color: var(--text-1);
}

.dock-lyrics {
  flex: 1;
  min-height: 0;
  padding: 0 10px 10px;
}
</style>
