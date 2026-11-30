<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { FluereButton } from '@fluere-vue/ui'
import Icons from '../components/Icons.vue'
import MediaCard from '../components/MediaCard.vue'
import { api } from '../api'
import { usePlayer } from '../stores/player'
import { useLibrary } from '../stores/library'
import { useToasts } from '../stores/toasts'
import type { Track } from '../types'

const player = usePlayer()
const library = useLibrary()
const toasts = useToasts()

/** 继续收听：最近播放去重后取前 8 首，给首页一个“接着听”的入口 */
const resume = computed(() => {
  const seen = new Set<number>()
  const out: Track[] = []
  for (const r of library.recent) {
    if (seen.has(r.track.aid)) continue
    seen.add(r.track.aid)
    out.push(r.track)
    if (out.length >= 8) break
  }
  return out
})

const rankComp = ref<Track[]>([])
const rankNew = ref<Track[]>([])
const region = ref<Track[]>([])
const loading = ref(true)

async function load(): Promise<void> {
  loading.value = true
  const results = await Promise.allSettled([
    api.bili.rank('comprehensive'),
    api.bili.rank('new'),
    api.bili.regionRank()
  ])
  rankComp.value = results[0].status === 'fulfilled' ? results[0].value : []
  rankNew.value = results[1].status === 'fulfilled' ? results[1].value : []
  region.value = results[2].status === 'fulfilled' ? results[2].value : []
  if (results.every((r) => r.status === 'rejected')) {
    toasts.push('排行数据加载失败，请检查网络', 'error')
  }
  loading.value = false
}

function playSection(tracks: Track[], i: number): void {
  player.playAll(tracks, i)
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="page-title">发现音乐</div>
        <div class="page-sub">B站音乐区 · 综合排行与新歌</div>
      </div>
      <div class="page-head-actions">
        <FluereButton appearance="secondary" :disabled="loading" @click="load()">
          <template #icon><Icons name="refresh" :size="14" /></template>
          刷新
        </FluereButton>
      </div>
    </div>

    <section v-if="resume.length" class="section section--first">
      <div class="section-head">
        <h2 class="section-title">继续收听</h2>
        <FluereButton appearance="subtle" size="small" @click="playSection(resume, 0)">
          <template #icon><Icons name="play" :size="12" /></template>
          从最近一首继续
        </FluereButton>
      </div>
      <div class="hscroll">
        <MediaCard v-for="t in resume" :key="t.aid" :track="t" />
      </div>
    </section>

    <section class="section" :class="{ 'section--first': !resume.length }">
      <div class="section-head">
        <h2 class="section-title">音乐区综合排行</h2>
        <FluereButton v-if="rankComp.length" appearance="primary" size="small" @click="playSection(rankComp, 0)">
          <template #icon><Icons name="play" :size="12" /></template>
          全部播放
        </FluereButton>
      </div>

      <div v-if="loading" class="hscroll">
        <div v-for="i in 6" :key="i" class="card-skel">
          <div class="skeleton card-skel-cover" />
          <div class="skeleton" style="width: 76%; height: 11px" />
          <div class="skeleton" style="width: 48%; height: 9px" />
        </div>
      </div>

      <div v-else-if="rankComp.length" class="hscroll">
        <MediaCard v-for="(t, i) in rankComp" :key="t.aid" :track="t" :rank="i + 1" />
      </div>

      <div v-else class="empty-hint">
        <Icons name="flame" :size="26" />
        <span>暂无排行数据</span>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">最新音乐</h2>
        <FluereButton v-if="rankNew.length" appearance="subtle" size="small" @click="playSection(rankNew, 0)">
          <template #icon><Icons name="play" :size="12" /></template>
          全部播放
        </FluereButton>
      </div>

      <div v-if="loading" class="hscroll">
        <div v-for="i in 6" :key="i" class="card-skel">
          <div class="skeleton card-skel-cover" />
          <div class="skeleton" style="width: 70%; height: 11px" />
          <div class="skeleton" style="width: 42%; height: 9px" />
        </div>
      </div>

      <div v-else-if="rankNew.length" class="hscroll">
        <MediaCard v-for="t in rankNew" :key="t.aid" :track="t" />
      </div>

      <div v-else class="empty-hint">
        <Icons name="flame" :size="26" />
        <span>暂无最新音乐</span>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">音乐区月榜</h2>
        <FluereButton v-if="region.length" appearance="subtle" size="small" @click="playSection(region, 0)">
          <template #icon><Icons name="play" :size="12" /></template>
          全部播放
        </FluereButton>
      </div>

      <div v-if="loading" class="hscroll">
        <div v-for="i in 6" :key="i" class="card-skel">
          <div class="skeleton card-skel-cover" />
          <div class="skeleton" style="width: 80%; height: 11px" />
          <div class="skeleton" style="width: 46%; height: 9px" />
        </div>
      </div>

      <div v-else-if="region.length" class="hscroll">
        <MediaCard v-for="(t, i) in region" :key="t.aid" :track="t" :rank="i + 1" />
      </div>

      <div v-else class="empty-hint">
        <Icons name="flame" :size="26" />
        <span>暂无月榜数据</span>
      </div>
    </section>
  </div>
</template>

<style scoped>
.section--first {
  margin-top: 4px;
}
.section + .section {
  margin-top: 22px;
}

.card-skel {
  width: 168px;
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.card-skel-cover {
  width: 168px;
  height: 168px;
  border-radius: var(--radius-md);
}
</style>
