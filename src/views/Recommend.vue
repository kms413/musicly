<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { FluereButton } from '@fluere-vue/ui'
import Icons from '../components/Icons.vue'
import TrackList from '../components/TrackList.vue'
import { api } from '../api'
import { usePlayer } from '../stores/player'
import type { Track } from '../types'

const player = usePlayer()

const videos = ref<Track[]>([])
const page = ref(1)
const total = ref(0)
const loading = ref(false)

async function load(reset = false): Promise<void> {
  loading.value = true
  try {
    const p = reset ? 1 : page.value
    const d = await api.bili.popular(p)
    videos.value = reset ? d.videos : [...videos.value, ...d.videos]
    total.value = d.total
    page.value = reset ? 1 : page.value + 1
  } catch {
    /* 静默失败，TrackList 显示空态 */
  }
  loading.value = false
}

onMounted(() => load(true))
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="page-title">推荐热门</div>
        <div class="page-sub">B站热门视频流 · 空格键暂停/播放</div>
      </div>
      <div class="page-head-actions">
        <FluereButton appearance="primary" :disabled="!videos.length" @click="player.playAll(videos, 0)">
          <template #icon><Icons name="play" :size="13" /></template>
          播放全部
        </FluereButton>
      </div>
    </div>

    <TrackList :tracks="videos" :loading="loading" empty-text="热门数据加载失败" />

    <div v-if="videos.length && videos.length < total" class="load-more">
      <FluereButton appearance="secondary" :disabled="loading" @click="load()">
        {{ loading ? '加载中' : '加载更多' }}
      </FluereButton>
    </div>
  </div>
</template>

<style scoped>
.load-more {
  display: flex;
  justify-content: center;
  padding: 20px 0 4px;
}
</style>
