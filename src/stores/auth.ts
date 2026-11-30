import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '../api'
import { EMPTY_USER, type UserState } from '../types'
import { useToasts } from './toasts'

/**
 * 账号状态是全局的：侧边账号卡、设置页、收藏夹导入都要读它，
 * 扫码登录弹窗也由这里统一开关，任何视图都能 `auth.open()`。
 */
export const useAuth = defineStore('auth', () => {
  const toasts = useToasts()

  const user = ref<UserState>({ ...EMPTY_USER })
  const dialogOpen = ref(false)
  /** 首次校验完成前不显示「未登录」，避免启动瞬间闪一下登录按钮 */
  const ready = ref(false)
  const busy = ref(false)

  const isLoggedIn = computed(() => user.value.isLogin && user.value.mid > 0)
  const displayName = computed(() => user.value.uname || 'B站用户')

  async function refresh(): Promise<void> {
    busy.value = true
    try {
      const next = await api.login.state()
      user.value = { ...EMPTY_USER, ...next }
    } catch {
      user.value = { ...EMPTY_USER }
    } finally {
      ready.value = true
      busy.value = false
    }
  }

  /** 扫码轮询拿到用户信息时直接写入，省一次 nav 往返 */
  function applyUser(next: UserState): void {
    user.value = { ...EMPTY_USER, ...next }
    ready.value = true
  }

  async function logout(): Promise<void> {
    busy.value = true
    try {
      await api.login.logout()
      await refresh()
      toasts.push('已退出登录', 'info')
    } finally {
      busy.value = false
    }
  }

  function open(): void {
    dialogOpen.value = true
  }

  function close(): void {
    dialogOpen.value = false
  }

  /** 需要登录的动作统一走这里：未登录就弹扫码框并返回 false */
  function requireLogin(): boolean {
    if (isLoggedIn.value) return true
    dialogOpen.value = true
    return false
  }

  return { user, isLoggedIn, displayName, dialogOpen, ready, busy, refresh, applyUser, logout, open, close, requireLogin }
})
