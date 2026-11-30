<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { FluereButton, FluereInput, FluereProgressRing, FluereToggleGroup, FluereToggleGroupItem } from '@fluere-vue/ui'
import Icons from '../components/Icons.vue'
import TrackList from '../components/TrackList.vue'
import { api } from '../api'
import { usePlayer } from '../stores/player'
import { useToasts } from '../stores/toasts'
import type { Track } from '../types'

const router = useRouter()
const player = usePlayer()
const toasts = useToasts()

const keyword = ref('')
const tab = ref<'video' | 'user'>('video')
const videos = ref<Track[]>([])
const users = ref<{ mid: number; uname: string; sign: string; avatar: string; fans: number }[]>([])
const loading = ref(false)
const searched = ref(false)
const lastKw = ref('')

/** 支持 BV/av 号与完整链接直达播放 */
const directId = computed(() => {
  const m = keyword.value.match(/(?:BV[0-9A-Za-z]{8,12})|(?:av\d{4,12})/i)
  if (!m) return null
  return m[0].toLowerCase().startsWith('av') ? { aid: Number(m[0].slice(2)) } : { bvid: m[0] }
})

async function doSearch(): Promise<void> {
  if (loading.value) return
  const kw = keyword.value.trim()
  if (!kw) return
  loading.value = true
  searched.value = true
  lastKw.value = kw
  try {
    if (directId.value) {
      const detail = await api.bili.view(directId.value)
      await player.playNow(detail)
      keyword.value = ''
      searched.value = false
      return
    }
    if (tab.value === 'video') {
      const r = await api.bili.search(kw)
      videos.value = r.videos
      if (!r.videos.length) toasts.push('没有找到相关视频', 'info')
    } else {
      users.value = await api.bili.searchUsers(kw)
    }
  } catch (err: any) {
    toasts.push(`搜索失败：${err?.message ?? err}`, 'error')
  }
  loading.value = false
}

function switchTab(t: 'video' | 'user'): void {
  tab.value = t
  if (searched.value && lastKw.value) void doSearch()
}

function fmtFans(n: number): string {
  if (n >= 100000000) return (n / 100000000).toFixed(1) + '亿'
  if (n >= 10000) return (n / 10000).toFixed(1) + '万'
  return String(n ?? 0)
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="page-title">搜索</div>
        <div class="page-sub">视频、UP主，或直接粘贴 BV / av 号与链接</div>
      </div>
    </div>

    <div class="search-bar">
      <FluereInput
        v-model="keyword"
        class="search-input"
        type="search"
        placeholder="搜索视频或 UP 主，回车播放 BV / av 号"
        @keydown.enter="doSearch()"
      />
      <FluereButton appearance="primary" :disabled="!keyword.trim()" @click="doSearch()">
        <template #icon>
          <FluereProgressRing v-if="loading" size="small" />
          <Icons v-else name="search" :size="13" />
        </template>
        搜索
      </FluereButton>
    </div>

    <div class="search-tabs">
      <FluereToggleGroup :model-value="tab" type="single" @update:model-value="(v: string) => switchTab(v as 'video' | 'user')">
        <FluereToggleGroupItem value="video">视频</FluereToggleGroupItem>
        <FluereToggleGroupItem value="user">UP主</FluereToggleGroupItem>
      </FluereToggleGroup>
      <span class="search-hint">{{ searched && lastKw ? `“${lastKw}” 的结果` : '' }}</span>
    </div>

    <TrackList
      v-if="tab === 'video'"
      :tracks="videos"
      :loading="loading"
      :empty-text="searched ? '没有找到相关视频' : '输入关键词开始搜索'"
    />

    <div v-else class="users-grid">
      <button
        v-for="u in users"
        :key="u.mid"
        type="button"
        class="user-card card card-hover"
        @click="router.push(`/space/${u.mid}`)"
      >
        <img v-if="u.avatar" class="uc-avatar" :src="u.avatar" referrerpolicy="no-referrer" alt="" />
        <span v-else class="uc-avatar uc-avatar--empty"><Icons name="user" :size="20" /></span>
        <span class="uc-meta">
          <span class="uc-name">{{ u.uname }}</span>
          <span class="uc-sign">{{ u.sign || '这个UP主很懒，什么都没写' }}</span>
          <span class="uc-fans">{{ fmtFans(u.fans) }} 粉丝</span>
        </span>
        <Icons name="chevron-right" :size="14" class="uc-go" />
      </button>

      <div v-if="searched && !users.length && !loading" class="empty-hint" style="grid-column: 1/-1">
        <Icons name="user" :size="26" />
        <span>没有找到相关用户</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.search-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.search-input {
  flex: 1;
}

.search-tabs {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}
.search-hint {
  font-size: var(--fs-xs);
  color: var(--text-4);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.users-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 10px;
}

.user-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  text-align: start;
}

.uc-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  flex: none;
  box-shadow: 0 0 0 1px var(--stroke-hairline);
}
.uc-avatar--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-subtle);
  color: var(--text-4);
}

.uc-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: 1;
  min-width: 0;
}
.uc-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.uc-sign {
  font-size: var(--fs-xs);
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.uc-fans {
  font-size: var(--fs-xs);
  color: var(--accent-fg);
  margin-top: 1px;
}

.uc-go {
  color: var(--text-4);
}
</style>
