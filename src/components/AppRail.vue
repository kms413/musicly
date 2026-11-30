<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icons from './Icons.vue'
import { proxyUrl } from '../types'
import { useAuth } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuth()

const items = [
  { to: '/discover', icon: 'compass', label: '发现' },
  { to: '/search', icon: 'search', label: '搜索' },
  { to: '/playlists', icon: 'list-music', label: '歌单' },
  { to: '/favorites', icon: 'heart', label: '收藏' },
  { to: '/recent', icon: 'clock', label: '最近播放' },
  { to: '/downloads', icon: 'download', label: '下载' }
]

const activePath = computed(() => {
  const p = route.path
  if (p.startsWith('/playlists')) return '/playlists'
  if (p.startsWith('/space')) return '/search'
  return p
})

const avatarSrc = computed(() => (auth.user.avatar ? proxyUrl(auth.user.avatar) : ''))

function go(to: string): void {
  if (route.path !== to) void router.push(to)
}

function onAccount(): void {
  if (auth.isLoggedIn) go('/settings')
  else auth.open()
}
</script>

<template>
  <nav class="rail" aria-label="主导航">
    <div class="rail-brand">
      <span class="rail-mark" aria-hidden="true">
        <i /><i /><i />
      </span>
    </div>

    <div class="rail-group">
      <button
        v-for="it in items"
        :key="it.to"
        type="button"
        class="rail-item"
        :class="{ 'is-selected': activePath === it.to }"
        :data-tip="it.label"
        :aria-label="it.label"
        :aria-current="activePath === it.to ? 'page' : undefined"
        @click="go(it.to)"
      >
        <Icons :name="it.icon" :size="16" />
      </button>
    </div>

    <div class="rail-spacer" />

    <div class="rail-group rail-group--end">
      <button
        type="button"
        class="rail-item rail-account"
        :data-tip="auth.isLoggedIn ? auth.displayName : '登录'"
        :aria-label="auth.isLoggedIn ? '账号设置' : '登录'"
        @click="onAccount()"
      >
        <img v-if="avatarSrc" :src="avatarSrc" alt="" class="rail-avatar" />
        <Icons v-else name="user" :size="16" />
      </button>
      <button
        type="button"
        class="rail-item"
        :class="{ 'is-selected': activePath === '/settings' }"
        data-tip="设置"
        aria-label="设置"
        @click="go('/settings')"
      >
        <Icons name="settings" :size="16" />
      </button>
    </div>
  </nav>
</template>

<style scoped>
/* WinUI NavigationView 紧凑面板：48 宽、40 项、8 圆角、3×16 选区指示条 */
.rail {
  flex: none;
  width: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 0 8px;
  background: transparent;
  border-inline-end: 1px solid var(--stroke-hairline);
  -webkit-app-region: drag;
}

.rail-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-bottom: 6px;
}
.rail-mark {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 1.5px;
  width: 24px;
  height: 24px;
  padding: 5px 4px;
  border-radius: 6px;
  background: var(--accent-fill);
  box-sizing: border-box;
}
.rail-mark i {
  width: 2.5px;
  border-radius: 2px;
  background: #fff;
}
.rail-mark i:nth-child(1) {
  height: 7px;
}
.rail-mark i:nth-child(2) {
  height: 12px;
}
.rail-mark i:nth-child(3) {
  height: 9px;
}

.rail-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  -webkit-app-region: no-drag;
}

.rail-spacer {
  flex: 1;
  min-height: 8px;
}

.rail-item {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 36px;
  border-radius: var(--radius-lg);
  color: var(--text-2);
  background: transparent;
  transition:
    background-color var(--dur-fast) var(--curve-ease),
    color var(--dur-fast) var(--curve-ease);
}
.rail-item:hover {
  background: var(--bg-subtle);
  color: var(--text-1);
}
.rail-item:active {
  background: var(--bg-subtle-hover);
  color: var(--text-2);
}
.rail-item.is-selected {
  background: var(--bg-subtle);
  color: var(--text-1);
}
.rail-item.is-selected:hover {
  background: var(--bg-subtle-hover);
}
/* 选中指示条在项内部左缘，3×16、圆角 2 —— WinUI NavigationViewItem */
.rail-item.is-selected::before {
  content: '';
  position: absolute;
  inset-inline-start: 0;
  top: 50%;
  translate: 0 -50%;
  width: 3px;
  height: 16px;
  border-radius: 2px;
  background: var(--accent-fill);
}
.rail-item:focus-visible {
  outline: 2px solid var(--accent-fg);
  outline-offset: -2px;
}

/* 悬停提示：与 WinUI ToolTip 同款小卡片，向右浮出 */
.rail-item::after {
  content: attr(data-tip);
  position: absolute;
  inset-inline-start: calc(100% + 8px);
  top: 50%;
  translate: 0 -50%;
  z-index: 60;
  padding: 3px 8px;
  border-radius: var(--radius-sm);
  background: var(--bg-card);
  border: 1px solid var(--stroke-hairline);
  box-shadow: var(--shadow-8);
  color: var(--text-1);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--dur-fast) var(--curve-ease);
}
.rail-item:hover::after,
.rail-item:focus-visible::after {
  opacity: 1;
  transition-delay: 350ms;
}

.rail-avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  object-fit: cover;
  box-shadow: 0 0 0 1px var(--stroke-hairline);
}
</style>
