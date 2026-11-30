<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { FluereAppWindow, FluereConfigProvider } from '@fluere-vue/ui'
import AppRail from './components/AppRail.vue'
import LibrarySidebar from './components/LibrarySidebar.vue'
import RightDock from './components/RightDock.vue'
import PlayerBar from './components/PlayerBar.vue'
import NowPlaying from './components/NowPlaying.vue'
import Toasts from './components/Toasts.vue'
import LoginDialog from './components/LoginDialog.vue'
import Icons from './components/Icons.vue'
import { usePlayer } from './stores/player'
import { useLibrary } from './stores/library'
import { useSettings } from './stores/settings'
import { useAuth } from './stores/auth'
import { useDownloads } from './stores/downloads'
import { api } from './api'

const route = useRoute()
const router = useRouter()
const player = usePlayer()
const library = useLibrary()
const settings = useSettings()
const auth = useAuth()
const downloads = useDownloads()

const isMax = ref(false)

/** 歌单相关路由才展开二级栏，其余页面把宽度让给内容 */
const showSidebar = computed(() => route.path.startsWith('/playlists'))

const rankOf = (p: string): number => {
  const order = ['/discover', '/search', '/playlists', '/favorites', '/recent', '/downloads', '/settings']
  if (p.startsWith('/playlists')) return order.indexOf('/playlists')
  if (p.startsWith('/space')) return order.indexOf('/search')
  const i = order.indexOf(p)
  return i < 0 ? order.length : i
}
const viewDir = ref<'fade' | 'fwd' | 'back'>('fade')

watch(
  () => route.path,
  (p, prev) => {
    if (!prev) {
      viewDir.value = 'fade'
      return
    }
    viewDir.value = rankOf(p) >= rankOf(prev) ? 'fwd' : 'back'
  },
  { immediate: true }
)

function setMax(v: boolean): void {
  if (v) api.window.maximizeToggle()
  else if (isMax.value) api.window.maximizeToggle()
}

async function focusSearch(): Promise<void> {
  if (route.path !== '/search') await router.push('/search')
  await nextTick()
  const input = document.querySelector('.search-bar input') as HTMLInputElement | null
  input?.focus()
  input?.select()
}

function onKeydown(e: KeyboardEvent): void {
  const target = e.target as HTMLElement
  const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
  if (e.code === 'Escape') {
    if (player.dock !== 'none') player.closeDock()
    else if (player.showNowPlaying) player.showNowPlaying = false
    return
  }
  if (typing) return
  if (e.code === 'Space') {
    e.preventDefault()
    player.toggle()
  } else if (e.code === 'ArrowRight' && e.ctrlKey) {
    player.next()
  } else if (e.code === 'ArrowLeft' && e.ctrlKey) {
    player.prev()
  } else if (e.key === '/') {
    e.preventDefault()
    void focusSearch()
  } else if (e.key.toLowerCase() === 'q') {
    player.toggleDock('queue')
  } else if (e.key.toLowerCase() === 'l') {
    player.toggleDock('lyrics')
  }
}

let offTray: (() => void) | null = null
let offMax: (() => void) | null = null

let lastAuthCheck = 0
function onWindowFocus(): void {
  if (Date.now() - lastAuthCheck < 60_000) return
  lastAuthCheck = Date.now()
  void auth.refresh()
}

onMounted(async () => {
  isMax.value = await api.window.isMaximized()
  offMax = api.window.onMaximizedChange((v) => (isMax.value = v))
  await settings.load()
  await auth.refresh()
  lastAuthCheck = Date.now()
  await player.init()
  await library.load()
  await downloads.init()
  offTray = api.tray.onCommand((cmd) => {
    if (cmd === 'toggle') player.toggle()
    else if (cmd === 'prev') player.prev()
    else if (cmd === 'next') player.next()
  })
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('focus', onWindowFocus)
  // 供自动化测试/调试使用
  ;(window as any).__bm = { player, library, settings, auth, router }
})

onBeforeUnmount(() => {
  offTray?.()
  offMax?.()
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('focus', onWindowFocus)
})
</script>

<template>
  <FluereConfigProvider locale="zh-Hans">
    <div class="mica-bg" />
    <FluereAppWindow
      class="app-window"
      :maximized="isMax"
      :draggable="false"
      :show-caption-buttons="false"
      @maximize="setMax(true)"
      @restore="setMax(false)"
      @close="api.window.close()"
    >
      <template #content>
        <div class="window-content">
          <div class="workbench">
            <AppRail />
            <LibrarySidebar v-if="showSidebar" />

            <main class="main">
              <div class="titlebar-strip" @dblclick="api.window.maximizeToggle()">
                <div class="win-controls no-drag">
                  <button type="button" aria-label="最小化" title="最小化" @click="api.window.minimize()">
                    <Icons name="minimize" :size="12" />
                  </button>
                  <button
                    type="button"
                    :aria-label="isMax ? '还原' : '最大化'"
                    :title="isMax ? '还原' : '最大化'"
                    @click="api.window.maximizeToggle()"
                  >
                    <Icons :name="isMax ? 'restore' : 'maximize'" :size="11" />
                  </button>
                  <button type="button" class="win-close" aria-label="关闭" title="关闭" @click="api.window.close()">
                    <Icons name="x" :size="12" />
                  </button>
                </div>
              </div>

              <router-view v-slot="{ Component, route: viewRoute }">
                <div class="view" :class="`view--${viewDir}`" :key="viewRoute.path">
                  <component :is="Component" />
                </div>
              </router-view>
            </main>

            <RightDock v-if="player.dock !== 'none'" />
          </div>

          <PlayerBar />
          <NowPlaying />
          <Toasts />
          <LoginDialog />
        </div>
      </template>
    </FluereAppWindow>
  </FluereConfigProvider>
</template>

<style scoped>
.app-window {
  position: fixed;
  inset: 0;
  background: transparent;
}

.window-content {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.workbench {
  flex: 1;
  min-height: 0;
  display: flex;
}

.main {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--bg-shell);
}

/* 无声的标题栏：只保留拖拽与悬停才出现的窗口按钮 */
.titlebar-strip {
  position: absolute;
  inset: 0 0 auto 0;
  height: 30px;
  z-index: 30;
  -webkit-app-region: drag;
}

.win-controls {
  position: absolute;
  top: 3px;
  right: 6px;
  display: flex;
  gap: 2px;
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--dur-normal) var(--curve-ease);
  -webkit-app-region: no-drag;
}
.titlebar-strip:hover .win-controls,
.win-controls:focus-within {
  opacity: 1;
  pointer-events: auto;
}
.win-controls button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 22px;
  border-radius: var(--radius-sm);
  color: var(--text-3);
  transition:
    background-color var(--dur-fast) var(--curve-ease),
    color var(--dur-fast) var(--curve-ease);
}
.win-controls button:hover {
  background: var(--bg-subtle-hover);
  color: var(--text-1);
}
.win-controls button.win-close:hover {
  background: #c42b1c;
  color: #fff;
}

.view {
  height: 100%;
}
.view > * {
  height: 100%;
}

.view--fade {
  animation: view-fade 220ms var(--curve-decel);
}
.view--fwd {
  animation: view-in-right 300ms var(--curve-decel);
}
.view--back {
  animation: view-in-left 300ms var(--curve-decel);
}

@keyframes view-fade {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
@keyframes view-in-right {
  from {
    opacity: 0;
    transform: translateX(40px);
  }
}
@keyframes view-in-left {
  from {
    opacity: 0;
    transform: translateX(-40px);
  }
}
</style>
