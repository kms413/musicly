/** 简单 JSON 持久化存储（userData/data.json），防抖写盘 */
import { app } from 'electron'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'

class Store {
  private file = ''
  private data: Record<string, unknown> = {}
  private timer: NodeJS.Timeout | null = null

  init(): void {
    this.file = join(app.getPath('userData'), 'data.json')
    try {
      this.data = JSON.parse(readFileSync(this.file, 'utf-8'))
    } catch {
      this.data = {}
    }
  }

  get<T>(key: string, fallback: T): T {
    const v = this.data[key]
    return v === undefined ? fallback : (v as T)
  }

  set(key: string, value: unknown): void {
    this.data[key] = value
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => this.flush(), 250)
  }

  flush(): void {
    if (!this.file) return
    try {
      mkdirSync(dirname(this.file), { recursive: true })
      writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf-8')
    } catch (err) {
      console.error('storage flush failed:', err)
    }
  }
}

export const store = new Store()
