/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

declare module 'qrcode' {
  export function toDataURL(text: string, opts?: Record<string, unknown>): Promise<string>
}

interface Window {
  bmf: any
}
