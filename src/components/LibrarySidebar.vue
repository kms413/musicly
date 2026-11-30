<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icons from './Icons.vue'
import { useLibrary } from '../stores/library'

const route = useRoute()
const router = useRouter()
const library = useLibrary()

const playlists = computed(() => library.playlists)
const activeId = computed(() => (route.params.id ? String(route.params.id) : ''))
</script>

<template>
  <aside class="sidebar" aria-label="歌单">
    <header class="sb-head">
      <span class="sb-title">我的歌单</span>
      <span class="sb-count">{{ playlists.length }}</span>
      <button type="button" class="sb-new" title="新建歌单" aria-label="新建歌单" @click="router.push('/playlists')">
        <Icons name="plus" :size="14" />
      </button>
    </header>

    <div class="sb-list">
      <button
        v-for="p in playlists"
        :key="p.id"
        type="button"
        class="sb-row"
        :class="{ active: activeId === p.id }"
        :title="p.name"
        @click="router.push(`/playlists/${p.id}`)"
      >
        <Icons name="list-music" :size="14" class="sb-icon" />
        <span class="sb-name">{{ p.name }}</span>
        <span class="sb-num">{{ p.tracks.length }}</span>
      </button>

      <div v-if="!playlists.length" class="sb-empty">还没有歌单</div>
    </div>

    <footer class="sb-foot">
      <button type="button" class="sb-all" @click="router.push('/playlists')">管理全部歌单</button>
    </footer>
  </aside>
</template>

<style scoped>
.sidebar {
  flex: none;
  width: 232px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--bg-shell);
  border-inline-end: 1px solid var(--stroke-hairline);
}

.sb-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 14px 12px 8px 16px;
  flex: none;
}
.sb-title {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--text-2);
}
.sb-count {
  flex: 1;
  font-size: 11px;
  color: var(--text-4);
  font-variant-numeric: tabular-nums;
}
.sb-new {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--radius-sm);
  color: var(--text-3);
  transition: background-color var(--dur-fast) var(--curve-ease), color var(--dur-fast) var(--curve-ease);
}
.sb-new:hover {
  background: var(--bg-subtle-hover);
  color: var(--text-1);
}

.sb-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 8px 8px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.sb-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 8px;
  border-radius: var(--radius-sm);
  color: var(--text-2);
  text-align: start;
  transition: background-color var(--dur-fast) var(--curve-ease), color var(--dur-fast) var(--curve-ease);
}
.sb-row:hover {
  background: var(--bg-subtle);
  color: var(--text-1);
}
.sb-row.active {
  background: var(--accent-soft);
  color: var(--accent-fg);
}
.sb-icon {
  flex: none;
  opacity: 0.8;
}
.sb-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sb-num {
  font-size: 11px;
  color: var(--text-4);
  font-variant-numeric: tabular-nums;
}

.sb-empty {
  padding: 18px 10px;
  font-size: 12px;
  color: var(--text-4);
  text-align: center;
}

.sb-foot {
  flex: none;
  padding: 6px 12px 12px;
}
.sb-all {
  width: 100%;
  padding: 7px 8px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  color: var(--text-3);
  text-align: start;
  transition: background-color var(--dur-fast) var(--curve-ease), color var(--dur-fast) var(--curve-ease);
}
.sb-all:hover {
  background: var(--bg-subtle);
  color: var(--text-1);
}
</style>
