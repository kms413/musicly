#!/usr/bin/env node
/**
 * Inline the rendered app icons into the main process bundle.
 *
 * The window icon and tray icon are embedded as base64 so packaged builds do not
 * have to ship loose PNGs next to the asar. Regenerate after changing the icon:
 *
 *   npm run icons:app && npm run assets
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFileSync(join(root, p)).toString('base64')

const body = `// 自动生成：应用图标内联 base64（build/icon 产物 → scripts/gen-assets.mjs）
// 请勿手改；改图标后运行 npm run icons:app && npm run assets
export const ICON_PNG_BASE64 = '${read('build/icons/512x512.png')}'
export const TRAY_PNG_BASE64 = '${read('build/icons/32x32.png')}'
`

writeFileSync(join(root, 'electron/main/assets.gen.ts'), body)
console.log('electron/main/assets.gen.ts updated')
