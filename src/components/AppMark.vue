<script setup lang="ts">
/**
 * Product mark — the app icon reduced to a 20px glyph.
 *
 * Same drawing as `build/icon` (cobalt plate + white eighth note), so the
 * titlebar mark and the taskbar / launcher icon share one identity.
 */
withDefaults(defineProps<{ size?: number }>(), { size: 16 })
</script>

<template>
  <svg class="app-mark" :width="size" :height="size" viewBox="0 0 20 20" aria-hidden="true">
    <rect x="0.5" y="0.5" width="19" height="19" rx="5.25" class="plate" />
    <rect x="0.5" y="0.5" width="19" height="19" rx="5.25" class="rim" />
    <g transform="scale(0.01855469)" class="note">
      <g transform="translate(420.08,684.77) scale(0.9615)">
        <rect x="70" y="-470" width="64" height="533.8" />
        <path
          d="M 70,-426 C 70,-455 90,-470 122,-470 L 134,-470 C 295.5,-464.4 335.4,-316 270.8,-190 C 251.8,-296.4 221.4,-332.3 134,-368 L 134,-108 L 70,-108 Z"
        />
        <ellipse cx="0" cy="0" rx="140" ry="110" transform="rotate(-20)" />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.app-mark {
  display: block;
  flex: none;
}
.plate {
  fill: var(--accent-fill);
}
.rim {
  fill: none;
  stroke: rgba(255, 255, 255, 0.24);
  stroke-width: 1;
}
.note {
  fill: #fff;
}
</style>
