<script setup lang="ts">
import { FluereButton } from '@fluere-vue/ui'
import Icons from '../components/Icons.vue'
import TrackList from '../components/TrackList.vue'
import { useLibrary } from '../stores/library'
import { usePlayer } from '../stores/player'

const library = useLibrary()
const player = usePlayer()

const tracks = () => library.recent.map((r) => r.track)
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="page-title">最近播放</div>
        <div class="page-sub">{{ library.recent.length }} 首</div>
      </div>
      <div class="page-head-actions">
        <FluereButton appearance="secondary" :disabled="!library.recent.length" @click="library.recent = []">
          <template #icon><Icons name="trash" :size="13" /></template>
          清空
        </FluereButton>
        <FluereButton appearance="primary" :disabled="!library.recent.length" @click="player.playAll(tracks(), 0)">
          <template #icon><Icons name="play" :size="13" /></template>
          播放全部
        </FluereButton>
      </div>
    </div>

    <TrackList :tracks="tracks()" empty-text="播放过的音乐会出现在这里" />
  </div>
</template>
