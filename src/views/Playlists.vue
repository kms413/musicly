<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { FluereProgressRing } from '@fluere-vue/ui'
import { FluereButton, FluereInput } from '@fluere-vue/ui'
import Icons from '../components/Icons.vue'
import { useLibrary } from '../stores/library'
import { useToasts } from '../stores/toasts'
import { useAuth } from '../stores/auth'
import { api } from '../api'

const router = useRouter()
const library = useLibrary()
const toasts = useToasts()
const auth = useAuth()

const newName = ref('')
const showImport = ref(false)
const folders = ref<{ id: number; title: string; count: number }[]>([])
const importing = ref<number | null>(null)
const jsonFile = ref<HTMLInputElement | null>(null)

function create(): void {
  const name = newName.value.trim()
  if (!name) return
  const p = library.createPlaylist(name)
  newName.value = ''
  router.push(`/playlists/${p.id}`)
}

function exportJson(): void {
  const data = JSON.stringify(library.playlists, null, 2)
  const blob = new Blob([data], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `musicly-playlists-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(a.href)
  toasts.push('歌单已导出', 'success')
}

function importJson(e: Event): void {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result)) as { name: string; tracks?: unknown[] }[]
      let n = 0
      for (const item of Array.isArray(data) ? data : []) {
        if (item?.name) {
          library.createPlaylist(item.name, (item.tracks ?? []) as never[])
          n++
        }
      }
      toasts.push(`已导入 ${n} 个歌单`, 'success')
    } catch {
      toasts.push('JSON 格式错误', 'error')
    }
  }
  reader.readAsText(file)
  ;(e.target as HTMLInputElement).value = ''
}

async function openImport(): Promise<void> {
  if (!auth.requireLogin()) return
  showImport.value = true
  try {
    folders.value = await api.bili.favFolders()
  } catch (err: any) {
    toasts.push(err?.message ?? '请先登录', 'error')
    showImport.value = false
  }
}

async function importFolder(id: number): Promise<void> {
  importing.value = id
  try {
    const n = await library.importFromBilibili(id)
    toasts.push(`已导入 ${n} 首到新歌单`, 'success')
    showImport.value = false
  } catch (err: any) {
    toasts.push(`导入失败：${err?.message ?? err}`, 'error')
  }
  importing.value = null
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="page-title">歌单</div>
        <div class="page-sub">{{ library.playlists.length }} 个歌单 · 本地保存</div>
      </div>
      <div class="page-head-actions">
        <FluereButton appearance="secondary" @click="openImport()">
          <template #icon><Icons name="import" :size="13" /></template>
          B站收藏夹
        </FluereButton>
        <FluereButton appearance="secondary" @click="jsonFile?.click()">
          <template #icon><Icons name="import" :size="13" /></template>
          导入 JSON
        </FluereButton>
        <input ref="jsonFile" type="file" accept=".json" style="display: none" @change="importJson($event)" />
        <FluereButton appearance="secondary" @click="exportJson()">
          <template #icon><Icons name="export" :size="13" /></template>
          导出
        </FluereButton>
      </div>
    </div>

    <div class="create-row">
      <FluereInput v-model="newName" class="create-input" placeholder="输入名称新建歌单" @keydown.enter="create()" />
      <FluereButton appearance="primary" :disabled="!newName.trim()" @click="create()">
        <template #icon><Icons name="plus" :size="13" /></template>
        新建
      </FluereButton>
    </div>

    <div class="pl-grid">
      <button
        v-for="p in library.playlists"
        :key="p.id"
        type="button"
        class="pl-card card card-hover"
        @click="router.push(`/playlists/${p.id}`)"
      >
        <span class="pl-cover">
          <img v-if="p.tracks[0]?.cover" :src="p.tracks[0].cover" referrerpolicy="no-referrer" alt="" />
          <Icons v-else name="list-music" :size="22" />
        </span>
        <span class="pl-meta">
          <span class="pl-name">{{ p.name }}</span>
          <span class="pl-count">{{ p.tracks.length }} 首</span>
        </span>
        <Icons name="chevron-right" :size="14" class="pl-go" />
      </button>

      <div v-if="!library.playlists.length" class="empty-hint" style="grid-column: 1/-1">
        <Icons name="list-music" :size="26" />
        <span>还没有歌单，新建一个或从 B站收藏夹导入</span>
      </div>
    </div>

    <Teleport to="body">
      <transition name="modal">
        <div v-if="showImport" class="modal-mask" @click.self="showImport = false">
          <div class="modal" role="dialog" aria-label="选择要导入的收藏夹">
            <header class="modal-head">
              <span>选择要导入的收藏夹</span>
              <button type="button" class="modal-close" aria-label="关闭" @click="showImport = false">
                <Icons name="x" :size="14" />
              </button>
            </header>

            <div class="modal-list">
              <button v-for="f in folders" :key="f.id" type="button" class="folder-row" @click="importFolder(f.id)">
                <Icons name="folder" :size="16" class="f-icon" />
                <span class="f-title">{{ f.title }}</span>
                <span class="f-count">{{ f.count }} 个内容</span>
                <FluereProgressRing v-if="importing === f.id" size="small" />
                <Icons v-else name="chevron-right" :size="13" class="f-go" />
              </button>

              <div v-if="!folders.length" class="empty-hint" style="padding: 40px">
                <Icons name="folder" :size="24" />
                <span>没有可导入的收藏夹</span>
              </div>
            </div>
          </div>
        </div>
      </transition>
    </Teleport>
  </div>
</template>

<style scoped>
.create-row {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}
.create-input {
  flex: 1;
}

.pl-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(212px, 1fr));
  gap: 10px;
}

.pl-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  text-align: start;
}

.pl-cover {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--bg-subtle);
  color: var(--text-4);
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  box-shadow: inset 0 0 0 1px var(--stroke-hairline);
}
.pl-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pl-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}
.pl-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pl-count {
  font-size: var(--fs-xs);
  color: var(--text-3);
}

.pl-go {
  color: var(--text-4);
  opacity: 0;
  transform: translateX(-2px);
  transition:
    opacity var(--dur-normal) var(--curve-ease),
    transform var(--dur-normal) var(--curve-decel);
}
.pl-card:hover .pl-go {
  opacity: 1;
  transform: none;
}

/* ---------- import dialog ---------- */
.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: light-dark(rgba(0, 0, 0, 0.32), rgba(0, 0, 0, 0.55));
  backdrop-filter: blur(2px);
}

.modal {
  width: 440px;
  max-height: 62vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg-card);
  border: 1px solid var(--stroke-hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-28);
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 10px 10px 18px;
  font-size: 14px;
  font-weight: 600;
  flex: none;
}

.modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-sm);
  color: var(--text-3);
  transition:
    background-color var(--dur-fast) var(--curve-ease),
    color var(--dur-fast) var(--curve-ease);
}
.modal-close:hover {
  background: var(--bg-subtle-hover);
  color: var(--text-1);
}

.modal-list {
  overflow-y: auto;
  padding: 0 8px 10px;
  flex: 1;
  min-height: 0;
}

.folder-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border-radius: var(--radius-sm);
  color: var(--text-2);
  text-align: start;
  transition:
    background-color var(--dur-fast) var(--curve-ease),
    color var(--dur-fast) var(--curve-ease);
}
.folder-row:hover {
  background: var(--bg-subtle);
  color: var(--text-1);
}
.f-icon {
  color: var(--text-3);
}
.f-title {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text-1);
  font-weight: 500;
  font-size: 13px;
}
.f-count {
  font-size: var(--fs-xs);
  color: var(--text-3);
}
.f-go {
  color: var(--text-4);
}

/* dialog motion: scrim fades, surface rises 12px and settles from 0.97 */
.modal-enter-active,
.modal-leave-active {
  transition: opacity var(--dur-gentle) var(--curve-ease);
}
.modal-enter-active .modal {
  transition:
    opacity var(--dur-gentle) var(--curve-decel),
    transform var(--dur-gentle) var(--curve-decel);
}
.modal-leave-active .modal {
  transition:
    opacity var(--dur-fast) var(--curve-accel),
    transform var(--dur-fast) var(--curve-accel);
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from .modal {
  opacity: 0;
  transform: translateY(12px) scale(0.97);
}
.modal-leave-to .modal {
  opacity: 0;
  transform: translateY(6px) scale(0.99);
}
</style>
