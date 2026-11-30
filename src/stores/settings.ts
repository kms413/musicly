import { defineStore } from 'pinia'
import { api } from '../api'
import { ref, watch } from 'vue'

export type ThemeMode = 'dark' | 'light' | 'auto'
export type LyricSourcePref = '' | 'subtitle' | 'danmaku' | 'qq'

export const useSettings = defineStore('settings', () => {
  const theme = ref<ThemeMode>('dark')
  const lyricSource = ref<LyricSourcePref>('')
  const closeToTray = ref(true)

  function applyTheme(): void {
    document.documentElement.dataset.theme = theme.value
  }

  async function load(): Promise<void> {
    const s = (await api.storage.get('settings', {})) as any
    theme.value = s.theme ?? 'dark'
    lyricSource.value = s.lyricSource ?? ''
    closeToTray.value = s.closeToTray !== false
    applyTheme()
  }

  async function persist(): Promise<void> {
    await api.storage.set('settings', {
      theme: theme.value,
      lyricSource: lyricSource.value,
      closeToTray: closeToTray.value
    })
  }

  watch(theme, () => { applyTheme(); void persist() })
  watch(lyricSource, () => void persist())
  watch(closeToTray, () => void persist())

  return { theme, lyricSource, closeToTray, load, applyTheme }
})
