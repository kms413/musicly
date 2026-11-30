import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { api } from '../api'
import type { Playlist, RecentEntry, Track } from '../types'

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

export const useLibrary = defineStore('library', () => {
  const playlists = ref<Playlist[]>([])
  const favorites = ref<Track[]>([])
  const recent = ref<RecentEntry[]>([])

  async function load(): Promise<void> {
    playlists.value = await api.storage.get<Playlist[]>('playlists', [])
    favorites.value = await api.storage.get<Track[]>('favorites', [])
    recent.value = await api.storage.get<RecentEntry[]>('recent', [])
  }

  function persist(): void {
    void api.storage.set('playlists', playlists.value)
    void api.storage.set('favorites', favorites.value)
    void api.storage.set('recent', recent.value)
  }

  /* 播放列表 CRUD */
  function createPlaylist(name: string, tracks: Track[] = []): Playlist {
    const p: Playlist = { id: uid(), name, tracks, createdAt: Date.now() }
    playlists.value.unshift(p)
    return p
  }

  function deletePlaylist(id: string): void {
    playlists.value = playlists.value.filter((p) => p.id !== id)
  }

  function renamePlaylist(id: string, name: string): void {
    const p = playlists.value.find((x) => x.id === id)
    if (p) p.name = name
  }

  function addToPlaylist(id: string, tracks: Track[]): void {
    const p = playlists.value.find((x) => x.id === id)
    if (!p) return
    for (const t of tracks) {
      if (!p.tracks.some((x) => x.aid === t.aid)) p.tracks.push(t)
    }
  }

  function removeFromPlaylist(id: string, aid: number): void {
    const p = playlists.value.find((x) => x.id === id)
    if (p) p.tracks = p.tracks.filter((t) => t.aid !== aid)
  }

  /* 收藏 */
  function isFav(aid: number): boolean {
    return favorites.value.some((t) => t.aid === aid)
  }

  function toggleFav(track: Track): void {
    const i = favorites.value.findIndex((t) => t.aid === track.aid)
    if (i >= 0) favorites.value.splice(i, 1)
    else favorites.value.unshift({ ...track })
  }

  /* 最近播放 */
  function pushRecent(track: Track): void {
    recent.value = [
      { track: { ...track }, at: Date.now() },
      ...recent.value.filter((r) => r.track.aid !== track.aid)
    ].slice(0, 200)
  }

  async function importFromBilibili(mediaId: number): Promise<number> {
    const first = await api.bili.favList(mediaId, 1)
    const total = first.total
    const tracks: Track[] = [...first.videos]
    const pages = Math.ceil(total / 20)
    for (let pn = 2; pn <= Math.min(pages, 25); pn++) {
      const d = await api.bili.favList(mediaId, pn)
      tracks.push(...d.videos)
    }
    const folderName = (await api.bili.favFolders()).find((f) => f.id === mediaId)?.title ?? 'B站收藏夹'
    createPlaylist(folderName, tracks)
    return tracks.length
  }

  watch([playlists, favorites, recent], persist, { deep: true })

  return {
    playlists,
    favorites,
    recent,
    load,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    addToPlaylist,
    removeFromPlaylist,
    isFav,
    toggleFav,
    pushRecent,
    importFromBilibili
  }
})
