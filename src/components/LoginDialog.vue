<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import QRCode from 'qrcode'
import { FluereButton, FluereContentDialog, FluereInput, FluereProgressRing, FluereToggleGroup, FluereToggleGroupItem } from '@fluere-vue/ui'
import type { FluereContentDialogClosedEventArgs } from '@fluere-vue/ui'
import Icons from './Icons.vue'
import { api } from '../api'
import { proxyUrl } from '../types'
import { useAuth } from '../stores/auth'
import { useToasts } from '../stores/toasts'

type Status = 'loading' | 'waiting' | 'scanned' | 'success' | 'expired' | 'error'

const auth = useAuth()
const toasts = useToasts()

type Method = 'qr' | 'sms' | 'password'

const method = ref<Method>('qr')
const formError = ref('')
const submitting = ref(false)

const tel = ref('')
const smsCode = ref('')
const smsKey = ref('')
const cooldown = ref(0)
let cooldownTimer: number | null = null

const account = ref('')
const password = ref('')

const status = ref<Status>('loading')
const qrDataUrl = ref('')
const errorText = ref('')
const secondsLeft = ref(180)
const ttlTotal = ref(180)

let qrKey = ''
let pollTimer: number | null = null
let tickTimer: number | null = null
let closeTimer: number | null = null
let failures = 0

const open = computed({
  get: () => auth.dialogOpen,
  set: (v: boolean) => {
    auth.dialogOpen = v
  }
})

const avatarSrc = computed(() => (auth.user.avatar ? proxyUrl(auth.user.avatar) : ''))
const showQr = computed(() => status.value === 'waiting' || status.value === 'scanned')
const ttlPercent = computed(() => Math.max(0, Math.min(100, (secondsLeft.value / ttlTotal.value) * 100)))

const statusText = computed(() => {
  switch (status.value) {
    case 'loading':
      return '正在获取二维码'
    case 'waiting':
      return `打开 B站 App 扫码 · ${secondsLeft.value} 秒后失效`
    case 'scanned':
      return '已扫码，请在手机上确认登录'
    case 'success':
      return `欢迎回来，${auth.displayName}`
    case 'expired':
      return '二维码已过期，请重新获取'
    case 'error':
      return errorText.value || '二维码获取失败'
    default:
      return ''
  }
})

function startCooldown(): void {
  cooldown.value = 60
  if (cooldownTimer) window.clearInterval(cooldownTimer)
  cooldownTimer = window.setInterval(() => {
    cooldown.value = Math.max(0, cooldown.value - 1)
    if (cooldown.value === 0 && cooldownTimer) {
      window.clearInterval(cooldownTimer)
      cooldownTimer = null
    }
  }, 1000)
}

function switchMethod(next: string): void {
  method.value = next as Method
  formError.value = ''
  if (method.value === 'qr') void generate()
}

function finishLogin(user: Parameters<typeof auth.applyUser>[0]): void {
  auth.applyUser(user)
  toasts.push(`欢迎，${auth.displayName}！`, 'success')
  open.value = false
}

async function sendSms(): Promise<void> {
  formError.value = ''
  const phone = tel.value.trim()
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    formError.value = '请输入 11 位手机号'
    return
  }
  submitting.value = true
  try {
    const r = await api.login.smsSend(phone)
    if (!r.ok) {
      formError.value = r.message
      return
    }
    smsKey.value = r.captchaKey ?? ''
    startCooldown()
    toasts.push('验证码已发送', 'success')
  } finally {
    submitting.value = false
  }
}

async function submitSms(): Promise<void> {
  formError.value = ''
  if (!/^1[3-9]\d{9}$/.test(tel.value.trim())) {
    formError.value = '请输入 11 位手机号'
    return
  }
  if (!/^\d{4,8}$/.test(smsCode.value.trim())) {
    formError.value = '请输入短信验证码'
    return
  }
  submitting.value = true
  try {
    const r = await api.login.smsLogin(tel.value.trim(), smsCode.value.trim(), smsKey.value)
    if (!r.ok || !r.user) {
      formError.value = r.message
      return
    }
    finishLogin(r.user)
  } finally {
    submitting.value = false
  }
}

async function submitPassword(): Promise<void> {
  formError.value = ''
  if (!account.value.trim() || !password.value) {
    formError.value = '请输入账号和密码'
    return
  }
  submitting.value = true
  try {
    const r = await api.login.password(account.value.trim(), password.value)
    if (!r.ok || !r.user) {
      formError.value = r.message
      return
    }
    password.value = ''
    finishLogin(r.user)
  } finally {
    submitting.value = false
  }
}

async function webLogin(): Promise<void> {
  formError.value = ''
  const ok = await api.login.web()
  if (!ok) {
    formError.value = '网页登录未完成'
    return
  }
  await auth.refresh()
  toasts.push(`欢迎，${auth.displayName}！`, 'success')
  open.value = false
}

function stopTimers(): void {
  if (pollTimer) {
    window.clearInterval(pollTimer)
    pollTimer = null
  }
  if (tickTimer) {
    window.clearInterval(tickTimer)
    tickTimer = null
  }
}

async function generate(): Promise<void> {
  stopTimers()
  failures = 0
  errorText.value = ''
  qrDataUrl.value = ''
  status.value = 'loading'

  try {
    const { url, key, expiresIn } = await api.login.qrGenerate()
    qrKey = key
    ttlTotal.value = expiresIn || 180
    secondsLeft.value = ttlTotal.value
    qrDataUrl.value = await QRCode.toDataURL(url, {
      width: 440,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b1b2b', light: '#ffffff' }
    })
    if (!auth.dialogOpen) return
    status.value = 'waiting'
    startTimers()
  } catch (err: any) {
    status.value = 'error'
    errorText.value = String(err?.message ?? err)
  }
}

function startTimers(): void {
  stopTimers()
  tickTimer = window.setInterval(() => {
    if (status.value !== 'waiting' && status.value !== 'scanned') return
    secondsLeft.value = Math.max(0, secondsLeft.value - 1)
    if (secondsLeft.value === 0) {
      status.value = 'expired'
      stopTimers()
    }
  }, 1000)

  pollTimer = window.setInterval(async () => {
    if (!qrKey || status.value === 'success' || status.value === 'expired') return
    try {
      const r = await api.login.qrPoll(qrKey)
      failures = 0
      if (r.ok) {
        status.value = 'success'
        stopTimers()
        if (r.user) auth.applyUser(r.user)
        else await auth.refresh()
        toasts.push(`欢迎，${auth.displayName}！`, 'success')
        closeTimer = window.setTimeout(() => (open.value = false), 1000)
        return
      }
      if (r.expired) {
        status.value = 'expired'
        stopTimers()
        return
      }
      if (r.code === 86090) status.value = 'scanned'
    } catch (err: any) {
      // 单次轮询失败不算致命：连续 3 次才结束本次会话
      failures += 1
      if (failures >= 3) {
        status.value = 'error'
        errorText.value = String(err?.message ?? err)
        stopTimers()
      }
    }
  }, 1500)
}

function onClosed(_e: FluereContentDialogClosedEventArgs): void {
  if (cooldownTimer) {
    window.clearInterval(cooldownTimer)
    cooldownTimer = null
  }
  // 刷新/重开都走弹窗里的按钮，避免「关闭→重开」的闪烁
  stopTimers()
  if (closeTimer) {
    window.clearTimeout(closeTimer)
    closeTimer = null
  }
  open.value = false
  status.value = 'loading'
  qrDataUrl.value = ''
}

watch(
  () => auth.dialogOpen,
  (isOpen) => {
    if (isOpen) void generate()
    else {
      stopTimers()
      qrKey = ''
    }
  }
)

onBeforeUnmount(stopTimers)
</script>

<template>
  <FluereContentDialog
    v-model:open="open"
    title="登录 Musicly"
    primary-button-text=""
    close-button-text="关闭"
    :default-button="'primary'"
    @closed="onClosed"
  >
    <div class="login">
      <FluereToggleGroup class="login-methods" :model-value="method" type="single" @update:model-value="switchMethod">
        <FluereToggleGroupItem value="qr">扫码</FluereToggleGroupItem>
        <FluereToggleGroupItem value="sms">验证码</FluereToggleGroupItem>
        <FluereToggleGroupItem value="password">密码</FluereToggleGroupItem>
      </FluereToggleGroup>

      <template v-if="method === 'qr'">
        <div class="qr-frame" :class="`is-${status}`">
          <img v-if="qrDataUrl && showQr" class="qr-img" :src="qrDataUrl" alt="B站登录二维码" />

          <div v-if="status === 'loading'" class="qr-overlay">
            <FluereProgressRing size="medium" />
            <span>正在生成二维码</span>
          </div>

          <div v-else-if="status === 'expired' || status === 'error'" class="qr-overlay qr-overlay--solid">
            <Icons name="refresh" :size="24" />
            <span>{{ status === 'expired' ? '二维码已过期' : '获取失败' }}</span>
            <FluereButton appearance="primary" size="small" @click="generate()">重新获取</FluereButton>
          </div>

          <div v-else-if="status === 'success'" class="qr-overlay qr-overlay--solid success">
            <span class="ok-badge">
              <img v-if="avatarSrc" :src="avatarSrc" alt="" />
              <Icons v-else name="success" :size="28" />
            </span>
            <span class="ok-name">{{ auth.displayName }}</span>
            <span class="ok-sub">{{ auth.user.level ? `Lv.${auth.user.level}` : '' }} 已登录</span>
          </div>

          <div v-else-if="status === 'scanned'" class="qr-scanned">
            <Icons name="check" :size="18" />
            已扫码
          </div>
        </div>

        <div class="ttl" :class="{ 'is-idle': !showQr }" aria-hidden="true">
          <span :style="{ width: `${showQr ? ttlPercent : 0}%` }" />
        </div>

        <p class="login-status" :class="`is-${status}`">{{ statusText }}</p>
      </template>

      <div v-else-if="method === 'sms'" class="login-form">
        <FluereInput v-model="tel" type="tel" placeholder="手机号（+86）" />
        <div class="form-row">
          <FluereInput v-model="smsCode" placeholder="短信验证码" @keydown.enter="submitSms()" />
          <FluereButton appearance="secondary" :disabled="cooldown > 0 || submitting" @click="sendSms()">
            {{ cooldown > 0 ? `${cooldown}s` : '获取验证码' }}
          </FluereButton>
        </div>
        <FluereButton appearance="primary" class="form-submit" :disabled="submitting" @click="submitSms()">
          登录
        </FluereButton>
      </div>

      <div v-else class="login-form">
        <FluereInput v-model="account" placeholder="手机号 / 邮箱 / 账号" />
        <FluereInput v-model="password" type="password" placeholder="密码" @keydown.enter="submitPassword()" />
        <FluereButton appearance="primary" class="form-submit" :disabled="submitting" @click="submitPassword()">
          登录
        </FluereButton>
      </div>

      <p v-if="formError" class="login-status is-error">{{ formError }}</p>

      <p class="login-note">
        扫码 / 验证码 / 密码登录都只把 Cookie 写进本机；遇到图形验证码时可直接
        <button type="button" class="link-btn" @click="webLogin()">使用网页登录</button>。
      </p>
    </div>
  </FluereContentDialog>
</template>

<style scoped>
.login {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 4px 0 6px;
}

.login-methods {
  margin-bottom: 2px;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 264px;
  padding: 10px 0 4px;
}
.form-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.form-row :deep(.fui-input-host) {
  flex: 1;
}
.form-submit {
  width: 100%;
}

.link-btn {
  padding: 0;
  color: var(--accent-fg);
  font-size: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}
.link-btn:hover {
  color: var(--accent-fg-hover);
}

.qr-frame {
  position: relative;
  width: 216px;
  height: 216px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: #fff;
  box-shadow: 0 0 0 1px var(--stroke-hairline), var(--shadow-8);
  transition: box-shadow var(--dur-slow) var(--curve-ease);
}
.qr-frame.is-success {
  box-shadow: 0 0 0 1px var(--accent-line), 0 0 0 5px color-mix(in srgb, var(--accent-fill) 14%, transparent);
}

.qr-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.qr-frame.is-expired .qr-img,
.qr-frame.is-error .qr-img {
  filter: blur(6px) saturate(0.6);
  opacity: 0.55;
}

.qr-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: var(--fs-sm);
  color: var(--text-3);
  text-align: center;
}
.qr-overlay--solid {
  background: var(--bg-card);
}
.qr-overlay.success {
  gap: 6px;
}

.ok-badge {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  overflow: hidden;
  color: var(--accent-fg);
  background: var(--accent-soft);
  box-shadow: 0 0 0 1px var(--accent-line);
}
.ok-badge img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ok-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  max-width: 180px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ok-sub {
  font-size: var(--fs-xs);
  color: var(--text-3);
}

.qr-scanned {
  position: absolute;
  left: 50%;
  bottom: 12px;
  translate: -50% 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--accent-fill);
  color: var(--accent-on);
  font-size: var(--fs-xs);
  font-weight: 600;
  box-shadow: var(--shadow-8);
}

/* 180s 有效期：一条 2px 的进度线，宽度按秒线性衰减 */
.ttl {
  width: 216px;
  height: 2px;
  border-radius: 1px;
  background: var(--bg-subtle-strong);
  overflow: hidden;
  transition: opacity var(--dur-normal) var(--curve-ease);
}
.ttl span {
  display: block;
  height: 100%;
  background: var(--accent-fill);
  transition: width 1s linear;
}
.ttl.is-idle {
  opacity: 0;
}

.login-status {
  font-size: var(--fs-sm);
  color: var(--text-2);
  text-align: center;
  min-height: 20px;
}
.login-status.is-success {
  color: var(--accent-fg);
  font-weight: 600;
}
.login-status.is-expired,
.login-status.is-error {
  color: var(--danger-fg);
}

.login-note {
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-4);
  text-align: center;
  max-width: 300px;
}
</style>
