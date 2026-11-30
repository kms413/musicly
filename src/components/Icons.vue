<script setup lang="ts">
import { computed } from 'vue'
import { ICONS_20, ICONS_24 } from '../icons/fluent'

/**
 * Fluent System Icons (20/24 grid, regular + filled) rendered as a single
 * currentColor glyph. Sizes above 20px automatically pick the 24px drawing so
 * stroke weights stay optically even from 13px to 72px.
 */
const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 20 })

const glyph = computed(() => {
  const use24 = props.size > 20 && ICONS_24[props.name]
  if (use24) return { box: 24, markup: ICONS_24[props.name] }
  const markup = ICONS_20[props.name] ?? ICONS_24[props.name] ?? ''
  return { box: markup ? (ICONS_20[props.name] ? 20 : 24) : 20, markup }
})
</script>

<template>
  <svg
    class="icon"
    :class="`icon-${name}`"
    :width="size"
    :height="size"
    :viewBox="`0 0 ${glyph.box} ${glyph.box}`"
    fill="currentColor"
    aria-hidden="true"
    focusable="false"
    v-html="glyph.markup"
  />
</template>

<style scoped>
.icon {
  flex: none;
  display: inline-block;
  vertical-align: middle;
  transition: color var(--dur-normal) var(--curve-ease);
}
</style>
