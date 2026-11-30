import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '../api'
import type { DownloadEntryLike, Track } from '../types'

export const useDownloads = defineStore('downloads', () => {
  const entries = ref<DownloadEntryLike[]>([])

  async function init(): Promise<void> {
    entries.value = await api.download.list()
    api.download.onProgress((entry: DownloadEntryLike) => {
      const i = entries.value.findIndex((x) => x.id === entry.id)
      if (i >= 0) entries.value.splice(i, 1, entry)
      else entries.value.unshift(entry)
    })
  }

  async function cancel(id: string): Promise<void> {
    await api.download.cancel(id)
  }

  async function start(track: Track): Promise<void> {
    await api.download.start(track)
  }

  return { entries, init, cancel, start }
})
