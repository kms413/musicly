// Generates src/icons/fluent.ts from @fluentui/svg-icons (MIT, Microsoft).
// Usage: npm run icons:fluent   (requires network; regenerated file is committed)
import { writeFileSync, mkdirSync } from 'node:fs'

const VERSION = '1.1.347'
const BASE = `https://cdn.jsdelivr.net/npm/@fluentui/svg-icons@${VERSION}/icons/`

// key -> [fluent name, variant]
const MAP = {
  compass: 'compass_northwest_regular',
  flame: 'fire_regular',
  search: 'search_regular',
  'list-music': 'text_bullet_list_ltr_regular',
  heart: 'heart_regular',
  'heart-filled': 'heart_filled',
  clock: 'history_regular',
  download: 'arrow_download_regular',
  upload: 'arrow_upload_regular',
  settings: 'settings_regular',
  play: 'play_filled',
  pause: 'pause_filled',
  'skip-back': 'previous_filled',
  'skip-forward': 'next_filled',
  volume: 'speaker_2_regular',
  'volume-x': 'speaker_mute_regular',
  queue: 'music_note_2_play_regular',
  mic: 'mic_regular',
  x: 'dismiss_regular',
  'chevron-down': 'chevron_down_regular',
  'chevron-up': 'chevron_up_regular',
  'chevron-left': 'chevron_left_regular',
  'chevron-right': 'chevron_right_regular',
  plus: 'add_regular',
  trash: 'delete_regular',
  user: 'person_regular',
  refresh: 'arrow_sync_regular',
  check: 'checkmark_regular',
  music: 'music_note_2_regular',
  external: 'open_regular',
  more: 'more_horizontal_regular',
  repeat: 'arrow_repeat_all_regular',
  'repeat-one': 'arrow_repeat_1_regular',
  qr: 'qr_code_regular',
  import: 'arrow_import_regular',
  export: 'arrow_export_regular',
  logout: 'sign_out_regular',
  'music-note': 'music_note_1_regular',
  folder: 'folder_regular',
  info: 'info_regular',
  warning: 'warning_regular',
  error: 'error_circle_regular',
  success: 'checkmark_circle_regular',
  subtitles: 'subtitles_regular',
  pin: 'pin_regular',
  edit: 'edit_regular',
  minimize: 'subtract_regular',
  maximize: 'square_regular',
  restore: 'square_multiple_regular'
}

async function fetchSvg(file) {
  const res = await fetch(`${BASE}${file}.svg`)
  if (!res.ok) throw new Error(`404 ${file}`)
  return res.text()
}

function inner(svg) {
  const m = svg.match(/^<svg[^>]*>([\s\S]*)<\/svg>\s*$/)
  if (!m) throw new Error('bad svg')
  return m[1]
    .replace(/fill="(?!currentColor)[^"]*"/g, 'fill="currentColor"')
    .replace(/\s+/g, ' ')
    .trim()
}

const out20 = {}
const out24 = {}
const missing = []

for (const [key, spec] of Object.entries(MAP)) {
  const name = spec.replace(/_(regular|filled)$/, '')
  const variant = spec.endsWith('_filled') ? 'filled' : 'regular'
  for (const [size, bucket] of [
    [20, out20],
    [24, out24]
  ]) {
    const file = `${name}_${size}_${variant}`
    try {
      bucket[key] = inner(await fetchSvg(file))
    } catch (e) {
      if (size === 24) continue
      missing.push(file)
    }
  }
}

const body = `// Auto-generated from @fluentui/svg-icons v${VERSION} (MIT, Microsoft Fluent System Icons)
// Do not edit by hand — regenerate with scripts/gen-icons.mjs
/* eslint-disable */

/** Inner SVG markup keyed by icon name. All glyphs share the 20px grid. */
export const ICONS_20: Record<string, string> = {
${Object.entries(out20)
  .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
  .join(',\n')}
}

/** 24px-grid counterparts, used automatically for sizes above 20. */
export const ICONS_24: Record<string, string> = {
${Object.entries(out24)
  .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
  .join(',\n')}
}
`

mkdirSync(new URL('../src/icons/', import.meta.url), { recursive: true })
writeFileSync(new URL('../src/icons/fluent.ts', import.meta.url), body)
console.log(`icons: 20=${Object.keys(out20).length} 24=${Object.keys(out24).length}`)
if (missing.length) {
  console.error('MISSING 20px icons:', missing.join(', '))
  process.exitCode = 1
}
