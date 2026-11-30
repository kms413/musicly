<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { FluereButton } from '@fluere-vue/ui'
import Icons from '../components/Icons.vue'
import TrackList from '../components/TrackList.vue'
import { api } from '../api'
import { usePlayer } from '../stores/player'
import type { Track } from '../types'

const route = useRoute()
const player = usePlayer()

const videos = ref<Track[]>([])
const pn = ref(1)
const total = ref(0)
const uname = ref('')
const loading = ref(false)

async function load(reset = false): Promise<void> {
  loading.value = true
  const mid = Number(route.params.mid)
  try {
    const page = reset ? 1 : pn.value
    const d = await api.bili.space(mid, page)
    videos.value = reset ? d.videos : [...videos.value, ...d.videos]
    total.value = d.total
    pn.value = reset ? 2 : pn.value + 1
    if (reset && d.videos.length) uname.value = d.videos[0].artist
  } catch {
    /* 空态兜底 */
  }
  loading.value = false
}

onMounted(() => load(true))
watch(() => route.params.mid, (v, old) => {
  if (v && v !== old && route.path.startsWith('/space')) load(true)
})
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="page-title">{{ uname || 'UP主' }}的投稿</div>
        <div class="page-sub">共 {{ total }} 个视频</div>
      </div>
      <div class="page-head-actions">
        <FluereButton appearance="primary" :disabled="!videos.length" @click="player.playAll(videos, 0)">
          <template #icon><Icons name="play" :size="13" /></template>
          播放全部
        </FluereButton>
      </div>
    </div>

    <TrackList :tracks="videos" :loading="loading" empty-text="加载失败或UP主没有投稿" />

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
