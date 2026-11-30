<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { FluereButton, FluereProgressBar } from '@fluere-vue/ui'
import Icons from '../components/Icons.vue'
import { useDownloads } from '../stores/downloads'
import { api } from '../api'

const downloads = useDownloads()

const dir = ref('')

async function refreshDir(): Promise<void> {
  dir.value = await api.download.getDir()
}

async function chooseDir(): Promise<void> {
  const next = await api.download.chooseDir()
  if (next) dir.value = next
}

onMounted(refreshDir)
const dirLabel = computed(() => dir.value.replace(/^\/home\/[^/]+/, '~'))

function pct(e: { received: number; total: number }): number {
  return e.total > 0 ? Math.min(100, Math.round((e.received / e.total) * 100)) : 0
}

function statusLabel(e: { status: string }): string {
  return e.status === 'downloading' ? '下载中' : e.status === 'done' ? '已完成' : e.status === 'error' ? '失败' : '已取消'
}

function iconFor(status: string): string {
  return status === 'done' ? 'check' : status === 'error' ? 'error' : status === 'downloading' ? 'download' : 'x'
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div class="dl-head">
        <div class="page-title">下载</div>
        <div class="dl-dir" :title="dir">
          <Icons name="folder" :size="13" />
          <span>{{ dirLabel || '读取中…' }}</span>
        </div>
      </div>
      <div class="page-head-actions">
        <FluereButton appearance="secondary" size="small" @click="chooseDir()">
          <template #icon><Icons name="folder" :size="12" /></template>
          更改目录
        </FluereButton>
        <FluereButton appearance="subtle" size="small" @click="api.download.openDir()">打开目录</FluereButton>
      </div>
    </div>

    <div class="dl-list">
      <div v-for="e in downloads.entries" :key="e.id" class="dl-row card">
        <div class="dl-icon" :class="e.status">
          <Icons :name="iconFor(e.status)" :size="17" />
        </div>

        <div class="dl-meta">
          <div class="dl-title">{{ e.title }}</div>
          <div class="dl-artist">{{ e.artist }}</div>
          <FluereProgressBar v-if="e.status === 'downloading'" :value="pct(e) / 100" class="dl-bar" />
          <div v-if="e.status === 'error' && e.error" class="dl-error">{{ e.error }}</div>
        </div>

        <div class="dl-right">
          <span class="dl-status" :class="e.status">
            <span class="dl-dot" aria-hidden="true" />
            {{ statusLabel(e) }}
          </span>
          <span v-if="e.status === 'downloading'" class="dl-pct">{{ pct(e) }}%</span>
          <FluereButton
            v-if="e.status === 'downloading'"
            appearance="transparent"
            icon-only
            size="small"
            aria-label="取消下载"
            title="取消下载"
            @click="downloads.cancel(e.id)"
          >
            <template #icon><Icons name="x" :size="13" /></template>
          </FluereButton>
          <FluereButton
            v-if="e.status === 'done'"
            appearance="transparent"
            icon-only
            size="small"
            aria-label="打开文件夹"
            title="打开文件夹"
            @click="api.download.openFolder(e.file)"
          >
            <template #icon><Icons name="folder" :size="14" /></template>
          </FluereButton>
        </div>
      </div>

      <div v-if="!downloads.entries.length" class="empty-hint">
        <Icons name="download" :size="26" />
        <span>在歌曲列表点下载按钮即可保存音频</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dl-head {
  min-width: 0;
}
.dl-dir {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  font-size: var(--fs-xs);
  color: var(--text-3);
  max-width: 52ch;
}
.dl-dir span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: start;
}

.dl-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dl-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
}

.dl-icon {
  width: 38px;
  height: 38px;
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  background: var(--bg-subtle);
  color: var(--text-3);
}
.dl-icon.downloading {
  color: var(--accent-fg);
}
.dl-icon.done {
  color: var(--accent-fg);
  background: var(--accent-soft);
}
.dl-icon.error {
  color: var(--danger-fg);
}

.dl-meta {
  flex: 1;
  min-width: 0;
}
.dl-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dl-artist {
  font-size: var(--fs-xs);
  color: var(--text-3);
}
.dl-bar {
  width: 100%;
  margin-top: 8px;
}
.dl-error {
  font-size: var(--fs-xs);
  color: var(--danger-fg);
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dl-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.dl-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: var(--fs-xs);
  font-weight: 500;
  color: var(--text-3);
}
.dl-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}
.dl-status.downloading,
.dl-status.done {
  color: var(--accent-fg);
}
.dl-status.error {
  color: var(--danger-fg);
}

.dl-pct {
  font-size: var(--fs-xs);
  color: var(--text-2);
  min-width: 38px;
  text-align: right;
}
</style>
