<script setup lang="ts">
import Icons from './Icons.vue'
import { useToasts, type Toast } from '../stores/toasts'

const toasts = useToasts()

const iconFor = (kind: Toast['kind']): string =>
  kind === 'error' ? 'error' : kind === 'success' ? 'success' : 'info'
</script>

<template>
  <transition-group name="toast" tag="div" class="toasts no-drag" aria-live="polite">
    <div v-for="t in toasts.list" :key="t.id" class="toast" :class="`toast--${t.kind}`" role="status">
      <Icons :name="iconFor(t.kind)" :size="15" class="toast-icon" />
      <span class="toast-text">{{ t.text }}</span>
      <button type="button" class="toast-close" aria-label="关闭提示" @click="toasts.dismiss(t.id)">
        <Icons name="x" :size="11" />
      </button>
    </div>
  </transition-group>
</template>

<style scoped>
.toasts {
  position: fixed;
  left: 16px;
  bottom: calc(var(--playerbar-h) + 14px);
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
  max-width: 400px;
}

.toast {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 10px 10px 12px;
  border-radius: var(--radius-lg);
  background: var(--bg-card);
  border: 1px solid var(--stroke-hairline);
  box-shadow: var(--shadow-16);
  color: var(--text-1);
  font-size: 12.5px;
  line-height: 1.45;
  pointer-events: auto;
}

.toast-icon {
  margin-top: 1px;
  color: var(--accent-fg);
}
.toast--error .toast-icon {
  color: var(--danger-fg);
}

.toast-text {
  flex: 1;
  min-width: 0;
  word-break: break-word;
}

.toast-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  flex: none;
  border-radius: var(--radius-sm);
  color: var(--text-4);
  transition:
    background-color var(--dur-fast) var(--curve-ease),
    color var(--dur-fast) var(--curve-ease);
}
.toast-close:hover {
  background: var(--bg-subtle-hover);
  color: var(--text-1);
}

/* enter from below-left, exit faster; movement between items is animated too */
.toast-enter-active {
  transition:
    opacity var(--dur-gentle) var(--curve-decel),
    transform var(--dur-gentle) var(--curve-decel);
}
.toast-leave-active {
  position: absolute;
  transition:
    opacity var(--dur-fast) var(--curve-accel),
    transform var(--dur-fast) var(--curve-accel);
}
.toast-move {
  transition: transform var(--dur-gentle) var(--curve-standard);
}
.toast-enter-from {
  opacity: 0;
  transform: translateY(10px) scale(0.98);
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(-8px);
}
</style>
