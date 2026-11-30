<script setup lang="ts">
/**
 * 自绘开关（WinUI ToggleSwitch 度量）：
 * 轨道 40×20、滑块 12、行程 20、悬停放大到 14、按下拉成 19×14 药丸。
 * 不依赖组件库的 clip-path 实现，颜色、几何、焦点环全部在这里定义，
 * 所以在任何主题/缩放下都是同一个形状。
 */
const props = withDefaults(
  defineProps<{ modelValue: boolean; disabled?: boolean; label?: string }>(),
  { disabled: false }
)

const emit = defineEmits<{ 'update:modelValue': [boolean] }>()

function toggle(): void {
  if (props.disabled) return
  emit('update:modelValue', !props.modelValue)
}
</script>

<template>
  <button
    type="button"
    role="switch"
    class="switch"
    :class="{ 'is-on': modelValue, 'is-disabled': disabled }"
    :aria-checked="modelValue"
    :aria-label="label"
    :disabled="disabled"
    @click="toggle"
    @keydown.space.prevent="toggle"
    @keydown.enter.prevent="toggle"
  >
    <span class="track">
      <span class="thumb" />
    </span>
  </button>
</template>

<style scoped>
.switch {
  --w: 40px;
  --h: 20px;
  --dot: 11px;
  --dot-hover: 13px;
  --pad: 4px;

  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  width: var(--w);
  height: var(--h);
  flex: none;
  padding: 0;
  border: 0;
  background: none;
  border-radius: var(--radius-pill);
  cursor: pointer;
}
.switch:focus-visible {
  outline: 2px solid var(--accent-fg);
  outline-offset: 2px;
}

.track {
  position: relative;
  display: block;
  width: var(--w);
  height: var(--h);
  border-radius: var(--radius-pill);
  background: light-dark(#e6e6e6, #3a3a3a);
  box-shadow: inset 0 0 0 1px light-dark(#8f8f8f, #8a8a8a);
  transition:
    background-color var(--dur-normal) var(--curve-ease),
    box-shadow var(--dur-normal) var(--curve-ease);
}

.thumb {
  position: absolute;
  top: 50%;
  left: var(--pad);
  width: var(--dot);
  height: var(--dot);
  border-radius: 50%;
  background: light-dark(#3d3d3d, #e6e6e6);
  transform: translateY(-50%);
  transition:
    left var(--dur-normal) var(--curve-standard),
    width var(--dur-normal) var(--curve-standard),
    height var(--dur-normal) var(--curve-standard),
    background-color var(--dur-normal) var(--curve-ease);
}

/* 悬停：滑块变大，轨道描边加深（WinUI PointerOver） */
.switch:hover:not(.is-disabled) .track {
  box-shadow: inset 0 0 0 1px light-dark(#5c5c5c, #b4b4b4);
}
.switch:hover:not(.is-disabled) .thumb {
  width: var(--dot-hover);
  height: var(--dot-hover);
}

/* 选中：品牌色轨道 + 白色滑块，滑块右移一个行程 */
.switch.is-on .track {
  background: var(--accent-fill);
  box-shadow: inset 0 0 0 1px var(--accent-fill);
}
.switch.is-on:hover:not(.is-disabled) .track {
  background: var(--accent-fill-hover);
  box-shadow: inset 0 0 0 1px var(--accent-fill-hover);
}
.switch.is-on .thumb {
  left: calc(var(--w) - var(--dot) - var(--pad));
  background: #fff;
}
.switch.is-on:hover:not(.is-disabled) .thumb {
  left: calc(var(--w) - var(--dot-hover) - var(--pad));
}

/* 按下：滑块拉成药丸（WinUI Pressed） */
.switch:active:not(.is-disabled) .thumb {
  width: 18px;
}
.switch.is-on:active:not(.is-disabled) .thumb {
  left: calc(var(--w) - 18px - var(--pad));
}

.switch.is-disabled {
  cursor: default;
  opacity: 0.45;
}
</style>
