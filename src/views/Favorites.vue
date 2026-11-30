<script setup lang="ts">
import { FluereButton } from '@fluere-vue/ui'
import Icons from '../components/Icons.vue'
import TrackList from '../components/TrackList.vue'
import { useLibrary } from '../stores/library'
import { usePlayer } from '../stores/player'
import type { Track } from '../types'

const library = useLibrary()
const player = usePlayer()

function remove(track: Track): void {
  library.toggleFav(track)
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="page-title">我的收藏</div>
        <div class="page-sub">{{ library.favorites.length }} 首 · 双击任意行播放</div>
      </div>
      <div class="page-head-actions">
        <FluereButton appearance="primary" :disabled="!library.favorites.length" @click="player.playAll(library.favorites, 0)">
          <template #icon><Icons name="play" :size="13" /></template>
          播放全部
        </FluereButton>
      </div>
    </div>

    <TrackList :tracks="library.favorites" removable empty-text="点歌曲行上的 ♥ 收藏喜欢的音乐" @remove="remove" />
  </div>
</template>
