import { defineStore } from 'pinia'

export interface Toast {
  id: number
  text: string
  kind: 'info' | 'error' | 'success'
}

let seq = 0

export const useToasts = defineStore('toasts', () => {
  const list: Toast[] = []

  function push(text: string, kind: Toast['kind'] = 'info'): void {
    const t = { id: ++seq, text, kind }
    list.push(t)
    if (list.length > 4) list.shift()
    setTimeout(() => dismiss(t.id), 4200)
  }

  function dismiss(id: number): void {
    const i = list.findIndex((x) => x.id === id)
    if (i >= 0) list.splice(i, 1)
  }

  return { list, push, dismiss }
})
