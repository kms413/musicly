<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { FluereButton, FluereInput } from '@fluere-vue/ui'
import Icons from '../components/Icons.vue'
import TrackList from '../components/TrackList.vue'
import { useLibrary } from '../stores/library'
import { usePlayer } from '../stores/player'

const route = useRoute()
const router = useRouter()
const library = useLibrary()
const player = usePlayer()

const playlist = computed(() => library.playlists.find((p) => p.id === route.params.id))
const editing = ref(false)
const editName = ref('')

function removeTrack(track: { aid: number }): void {
  if (playlist.value) library.removeFromPlaylist(playlist.value.id, track.aid)
}

function saveName(): void {
  if (playlist.value && editName.value.trim()) library.renamePlaylist(playlist.value.id, editName.value.trim())
  editing.value = false
}
</script>

<template>
  <div class="page">
    <div v-if="!playlist" class="empty-hint">
      <Icons name="list-music" :size="26" />
      <span>歌单不存在或已被删除</span>
      <FluereButton appearance="secondary" @click="router.push('/playlists')">返回歌单列表</FluereButton>
    </div>

    <template v-else>
      <div class="page-head">
        <div class="pd-title-row">
          <button type="button" class="pd-back" aria-label="返回" title="返回" @click="router.back()">
            <Icons name="chevron-left" :size="16" />
          </button>

          <div class="pd-head-text">
            <FluereInput
              v-if="editing"
              v-model="editName"
              class="rename-input"
              @keydown.enter="saveName()"
              @blur="saveName()"
            />
            <span v-else class="pd-title-line">
              <button type="button" class="page-title pd-title" title="双击重命名" @dblclick="editing = true; editName = playlist.name">
                {{ playlist.name }}
              </button>
              <button
                type="button"
                class="pd-rename"
                aria-label="重命名歌单"
                title="重命名歌单"
                @click="editing = true; editName = playlist.name"
              >
                <Icons name="edit" :size="14" />
              </button>
            </span>
            <div class="page-sub">{{ playlist.tracks.length }} 首 · 本地歌单</div>
          </div>
        </div>

        <div class="page-head-actions">
          <FluereButton appearance="secondary" :disabled="!playlist.tracks.length" @click="player.enqueue(playlist.tracks)">
            <template #icon><Icons name="plus" :size="13" /></template>
            入队
          </FluereButton>
          <FluereButton appearance="primary" :disabled="!playlist.tracks.length" @click="player.playAll(playlist.tracks, 0)">
            <template #icon><Icons name="play" :size="13" /></template>
            播放全部
          </FluereButton>
          <button
            type="button"
            class="pd-delete"
            aria-label="删除歌单"
            title="删除歌单"
            @click="library.deletePlaylist(playlist!.id); router.push('/playlists')"
          >
            <Icons name="trash" :size="15" />
          </button>
        </div>
      </div>

      <TrackList :tracks="playlist.tracks" removable empty-text="歌单还是空的，去发现页找点好听的吧" @remove="removeTrack" />
    </template>
  </div>
</template>

<style scoped>
.pd-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.pd-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: var(--radius-sm);
  color: var(--text-2);
  transition: background-color var(--dur-fast) var(--curve-ease);
}
.pd-back:hover {
  background: var(--bg-subtle);
  color: var(--text-1);
}

.pd-head-text {
  min-width: 0;
}

.pd-title-line {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}
.pd-rename {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: var(--radius-sm);
  color: var(--text-4);
  opacity: 0;
  transition: opacity var(--dur-fast) var(--curve-ease), background-color var(--dur-fast) var(--curve-ease);
}
.pd-title-line:hover .pd-rename,
.pd-rename:focus-visible {
  opacity: 1;
}
.pd-rename:hover {
  background: var(--bg-subtle);
  color: var(--text-1);
}

.pd-title {
  display: block;
  max-width: 46vw;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: start;
}

.rename-input {
  width: 280px;
}

.pd-delete {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-sm);
  color: var(--text-3);
  transition:
    background-color var(--dur-fast) var(--curve-ease),
    color var(--dur-fast) var(--curve-ease);
}
.pd-delete:hover {
  background: var(--bg-subtle-hover);
  color: var(--danger-fg);
}
</style>
