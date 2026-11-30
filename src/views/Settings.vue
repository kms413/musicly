<script setup lang="ts">
import { FluereButton, FluereRadioGroup, FluereRadioButton, FluereSelect } from '@fluere-vue/ui'
import AppSwitch from '../components/AppSwitch.vue'
import Icons from '../components/Icons.vue'
import AppMark from '../components/AppMark.vue'
import { computed, onMounted, ref } from 'vue'
import { proxyUrl } from '../types'
import { useSettings, type LyricSourcePref, type ThemeMode } from '../stores/settings'
import { useAuth } from '../stores/auth'
import { api } from '../api'

const settings = useSettings()
const auth = useAuth()

const avatarSrc = computed(() => (auth.user.avatar ? proxyUrl(auth.user.avatar) : ''))

/* 字幕浮窗：默认值由主进程按「是否平铺 WM」决定 */
const overlayOn = ref(false)
const overlayTiling = ref(false)
const downloadDir = ref('')

onMounted(async () => {
  const state = await api.overlay.state()
  overlayOn.value = state.enabled
  overlayTiling.value = state.tiling
  downloadDir.value = await api.download.getDir()
})

async function setOverlay(v: boolean): Promise<void> {
  const r = await api.overlay.setEnabled(v)
  overlayOn.value = r.enabled
}

async function chooseDownloadDir(): Promise<void> {
  const next = await api.download.chooseDir()
  if (next) downloadDir.value = next
}

async function resetDownloadDir(): Promise<void> {
  downloadDir.value = await api.download.resetDir()
}

const downloadDirLabel = computed(() => downloadDir.value.replace(/^\/home\/[^/]+/, '~'))
/** 账号摘要：等级 · 会员 · 粉丝 · 硬币，只显示有值的项 */
const metaLine = computed(() => {
  const bits: string[] = []
  if (auth.user.level) bits.push(`Lv.${auth.user.level}`)
  if (auth.user.vipLabel) bits.push(auth.user.vipLabel)
  if (auth.user.followers) bits.push(`粉丝 ${auth.user.followers}`)
  if (auth.user.coins) bits.push(`硬币 ${auth.user.coins}`)
  return bits.join(' · ') || '已登录'
})

const themes: { value: ThemeMode; label: string }[] = [
  { value: 'dark', label: '深色' },
  { value: 'light', label: '浅色' },
  { value: 'auto', label: '跟随系统' }
]

const lyricSourceItems = [
  { value: 'auto', text: '自动（字幕 → QQ音乐 → 弹幕）' },
  { value: 'subtitle', text: '优先 B站 CC/AI 字幕' },
  { value: 'qq', text: '优先 QQ 音乐 LRC' },
  { value: 'danmaku', text: '优先 弹幕时间轴' }
]

/** Select 的 value 不允许空串，用 auto 作哨兵值映射回“自动” */
const lyricSourceModel = computed({
  get: () => settings.lyricSource || 'auto',
  set: (v: string) => {
    settings.lyricSource = (v === 'auto' ? '' : v) as LyricSourcePref
  }
})

</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <div class="page-title">设置</div>
        <div class="page-sub">外观、歌词与播放行为</div>
      </div>
    </div>

    <!-- 账号 -->
    <section class="card sec">
      <h2 class="sec-title">B站账号</h2>

      <div v-if="auth.isLoggedIn" class="account-row">
        <img v-if="avatarSrc" class="acc-avatar" :src="avatarSrc" referrerpolicy="no-referrer" alt="" />
        <div v-else class="acc-avatar acc-avatar--empty"><Icons name="user" :size="18" /></div>
        <div class="acc-meta">
          <div class="acc-name">
            {{ auth.displayName }}
            <span v-if="auth.user.vipLabel" class="vip-tag">{{ auth.user.vipLabel }}</span>
          </div>
          <div class="acc-sub">{{ metaLine }}</div>
          <div v-if="auth.user.sign" class="acc-sign">{{ auth.user.sign }}</div>
        </div>
        <div class="acc-actions">
          <FluereButton appearance="subtle" :disabled="auth.busy" @click="auth.refresh()">
            <template #icon><Icons name="refresh" :size="14" /></template>
            刷新
          </FluereButton>
          <FluereButton appearance="secondary" :disabled="auth.busy" @click="auth.logout()">
            <template #icon><Icons name="logout" :size="14" /></template>
            退出登录
          </FluereButton>
        </div>
      </div>

      <div v-else class="account-row">
        <div class="acc-avatar acc-avatar--empty"><Icons name="user" :size="18" /></div>
        <div class="acc-meta">
          <div class="acc-name">未登录</div>
          <div class="acc-sub">扫码登录后可导入 B站收藏夹、获取高码率音频</div>
        </div>
        <FluereButton appearance="primary" @click="auth.open()">
          <template #icon><Icons name="qr" :size="14" /></template>
          扫码登录
        </FluereButton>
      </div>
    </section>

    <!-- 外观 -->
    <section class="card sec">
      <h2 class="sec-title">外观</h2>

      <div class="opt-row">
        <span class="opt-label">主题</span>
        <span class="opt-control">
          <FluereRadioGroup v-model="settings.theme" orientation="horizontal">
            <FluereRadioButton v-for="t in themes" :key="t.value" :value="t.value">{{ t.label }}</FluereRadioButton>
          </FluereRadioGroup>
        </span>
      </div>

      <div class="opt-row">
        <span class="opt-label">字幕浮窗</span>
        <span class="opt-control">
          <AppSwitch :model-value="overlayOn" label="字幕浮窗" @update:model-value="setOverlay" />
        </span>
      </div>

      <p class="opt-hint">
        在桌面置顶显示当前歌词行，可拖动到任意位置。强调色固定为 Fluent 蓝，不提供切换。
        <template v-if="overlayTiling">检测到平铺窗口管理器，默认关闭该浮窗。</template>
      </p>
    </section>

    <!-- 歌词 -->
    <section class="card sec">
      <h2 class="sec-title">歌词</h2>

      <div class="opt-row">
        <span class="opt-label">默认来源</span>
        <span class="opt-control">
          <FluereSelect
            v-model="lyricSourceModel"
            :items="lyricSourceItems"
            placeholder="自动"
            style="min-width: 300px"
          />
        </span>
      </div>

      <p class="opt-hint">三级来源：B站 CC/AI 字幕最准（自动转 LRC），QQ音乐 LRC 有正式歌词，弹幕时间轴作为兜底。播放页可随时切换。</p>
    </section>

    <!-- 下载 -->
    <section class="card sec">
      <h2 class="sec-title">下载</h2>

      <div class="opt-row">
        <span class="opt-label">保存位置</span>
        <span class="opt-control dir-control">
          <span class="dir-path" :title="downloadDir">{{ downloadDirLabel || '读取中…' }}</span>
          <FluereButton appearance="secondary" size="small" @click="chooseDownloadDir()">更改</FluereButton>
          <FluereButton appearance="subtle" size="small" @click="resetDownloadDir()">恢复默认</FluereButton>
        </span>
      </div>

      <p class="opt-hint">默认保存到 ~/Music/Musicly，文件名格式为「标题 - UP主.m4a」，同名文件自动追加序号。</p>
    </section>

    <!-- 行为 -->
    <section class="card sec">
      <h2 class="sec-title">行为</h2>

      <div class="opt-row">
        <span class="opt-label">关闭按钮隐藏到托盘</span>
        <span class="opt-control">
          <AppSwitch v-model="settings.closeToTray" label="关闭按钮隐藏到托盘" />
        </span>
      </div>

      <p class="opt-hint">隐藏后托盘图标仍在，可从托盘播放/暂停；要彻底退出请在托盘菜单选择“退出”。</p>
    </section>

    <!-- 关于 -->
    <section class="card sec">
      <h2 class="sec-title">关于</h2>

      <div class="about">
        <AppMark :size="44" />
        <div class="about-text">
          <div class="acc-name">Musicly v1.0.0</div>
          <div class="acc-sub">AGPL-3.0-or-later · 净室重写（不包含原作代码）</div>
          <div class="acc-sub">Vue 3 + FluereVue（WinUI 3 对齐组件库）+ Fluent System Icons</div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sec {
  padding: 2px 20px 16px;
  margin-bottom: 12px;
}

.sec-title {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  padding: 16px 0 10px;
}

.account-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.acc-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  flex: none;
}
.acc-avatar--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-subtle);
  color: var(--text-4);
}

.acc-meta {
  flex: 1;
  min-width: 0;
}
.acc-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.acc-sub {
  font-size: var(--fs-xs);
  color: var(--text-3);
  margin-top: 2px;
}
.acc-sign {
  font-size: var(--fs-xs);
  color: var(--text-4);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 52ch;
}
.vip-tag {
  display: inline-block;
  margin-left: 6px;
  padding: 0 6px;
  border-radius: var(--radius-pill);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 16px;
  color: var(--accent-fg);
  background: var(--accent-soft);
  box-shadow: inset 0 0 0 1px var(--accent-line);
  vertical-align: 1px;
}
.acc-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.opt-row {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  align-items: center;
  gap: 16px;
  padding: 8px 0;
}
.opt-row + .opt-row {
  border-top: 1px solid var(--stroke-hairline);
}

.opt-label {
  color: var(--text-2);
  font-size: 13px;
}
.opt-control {
  display: flex;
  align-items: center;
  min-width: 0;
}

.dir-control {
  gap: 8px;
}
.dir-path {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--text-2);
  padding: 5px 9px;
  border-radius: var(--radius-sm);
  background: var(--bg-subtle);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: start;
}

.opt-hint {
  font-size: var(--fs-xs);
  line-height: 1.6;
  color: var(--text-3);
  margin-top: 8px;
  max-width: 72ch;
}

.about {
  display: flex;
  align-items: center;
  gap: 14px;
}
.about-text {
  min-width: 0;
}
</style>
