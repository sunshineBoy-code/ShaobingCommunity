<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import {
  X,
  Palette,
  SlidersHorizontal,
  DownloadCloud,
  RefreshCw,
  Check,
  Sparkles,
  Sun,
  Moon,
  RotateCcw,
  Keyboard,
  EyeOff,
  Minus,
  Plus,
  Radar,
  MoonStar,
  Trash2,
  ChevronRight,
  Shield
} from 'lucide-vue-next'
import { useAppStore } from '../stores/appStore'
import { PURESB_SKINS } from '../data/themes'
import logoPng from '../assets/logo.png'

const store = useAppStore()
const md = new MarkdownIt({ breaks: true, linkify: true })

const renderedReleaseNotes = computed(() => {
  const raw = (store.updateState.releaseNotes || '').trim()
  if (!raw) return ''
  // electron-updater may supply rendered HTML from GitHub Atom feed or raw Markdown from API
  const html = /<[a-z][\s\S]*>/i.test(raw) ? raw : md.render(raw)
  return DOMPurify.sanitize(html)
})

const isRecordingKey = ref(false)
const bossKeyFeedback = ref('')
const bossKeyFeedbackOk = ref(true)
const newRadarKeyword = ref('')
const newRadarExclude = ref('')
const disguiseDraft = ref('')

const BOSS_KEY_PRESETS = ['Alt+Q', 'Ctrl+Shift+H', 'Alt+W', 'Ctrl+Alt+B', 'F9']
const RADAR_PRESETS = ['随机红包', '抽奖中', '发卡中', '100%可用', 'Claude', 'VPS', 'Gemini']
const RADAR_EXCLUDE_PRESETS = ['求购', '已出', '已结束', '失效']
const RADAR_INTERVALS = [1, 2, 5, 10]
const DISGUISE_PRESETS = ['系统设置', '文档阅读器', '工作笔记', '代码审查']
const OPACITY_PRESETS = [0.6, 0.8, 0.9, 1]
const SLEEP_MINUTE_OPTIONS = [5, 10, 20, 30]

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 60) return '刚刚'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`
  return `${Math.floor(diffSec / 86400)} 天前`
}

async function handleToggleRadar(): Promise<void> {
  await store.saveRadarConfig({
    ...store.radarConfig,
    enabled: !store.radarConfig.enabled
  })
}

async function handleRadarIntervalChange(mins: number): Promise<void> {
  await store.saveRadarConfig({
    ...store.radarConfig,
    intervalMinutes: mins
  })
}

async function handleAddRadarKeyword(raw?: string): Promise<void> {
  const kw = (raw ?? newRadarKeyword.value).trim()
  if (!kw) return
  if (store.radarConfig.keywords.some((k) => k.toLowerCase() === kw.toLowerCase())) {
    if (!raw) newRadarKeyword.value = ''
    return
  }
  await store.saveRadarConfig({
    ...store.radarConfig,
    keywords: [...store.radarConfig.keywords, kw]
  })
  if (!raw) newRadarKeyword.value = ''
}

async function handleRemoveRadarKeyword(kw: string): Promise<void> {
  await store.saveRadarConfig({
    ...store.radarConfig,
    keywords: store.radarConfig.keywords.filter((k) => k !== kw)
  })
}

async function handleAddRadarExclude(raw?: string): Promise<void> {
  const kw = (raw ?? newRadarExclude.value).trim()
  if (!kw) return
  const current = store.radarConfig.excludeKeywords || []
  if (current.some((k) => k.toLowerCase() === kw.toLowerCase())) {
    if (!raw) newRadarExclude.value = ''
    return
  }
  await store.saveRadarConfig({
    ...store.radarConfig,
    excludeKeywords: [...current, kw]
  })
  if (!raw) newRadarExclude.value = ''
}

async function handleRemoveRadarExclude(kw: string): Promise<void> {
  const current = store.radarConfig.excludeKeywords || []
  await store.saveRadarConfig({
    ...store.radarConfig,
    excludeKeywords: current.filter((k) => k !== kw)
  })
}

function handleOpenRadarHit(title: string, url: string): void {
  store.openUrlInReader(title, url)
  closeModal()
}

function handleOpacityInput(e: Event): void {
  const val = Number((e.target as HTMLInputElement).value)
  if (Number.isFinite(val)) {
    void store.updatePreferences({ windowOpacity: val })
  }
}

async function handleSaveDisguiseTitle(title?: string): Promise<void> {
  const next = (title ?? disguiseDraft.value).trim() || '文档阅读器'
  disguiseDraft.value = next
  await store.updatePreferences({
    disguiseEnabled: true,
    disguiseTitle: next
  })
}

function closeModal(): void {
  stopRecording()
  store.settingsModalOpen = false
}

function formatSpeed(bps?: number): string {
  if (!bps) return ''
  if (bps >= 1024 * 1024) return `${(bps / (1024 * 1024)).toFixed(1)} MB/s`
  return `${Math.round(bps / 1024)} KB/s`
}

function mapEventToAccelerator(e: KeyboardEvent): string | null {
  const ignoredOnlyModifiers = ['Control', 'Alt', 'Shift', 'Meta']
  if (ignoredOnlyModifiers.includes(e.key)) return null

  const parts: string[] = []
  if (e.ctrlKey) parts.push('Ctrl')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey) parts.push('Shift')
  if (e.metaKey) parts.push('Super')

  let mainKey = ''
  const code = e.code
  if (/^Key([A-Z])$/.test(code)) {
    mainKey = code.slice(3)
  } else if (/^Digit([0-9])$/.test(code)) {
    mainKey = code.slice(5)
  } else if (/^F([1-9]|1[0-2])$/.test(e.key)) {
    mainKey = e.key
  } else if (code === 'Space') {
    mainKey = 'Space'
  } else if (code === 'Backquote') {
    mainKey = '`'
  } else if (
    ['Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'Comma', 'Period', 'Slash'].includes(
      code
    )
  ) {
    mainKey = e.key.length === 1 ? e.key.toUpperCase() : ''
  } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    mainKey = e.key.replace('Arrow', '')
  } else if (
    ['Tab', 'Backspace', 'Delete', 'Insert', 'Home', 'End'].includes(e.key)
  ) {
    mainKey = e.key
  }

  if (!mainKey) return null
  if (parts.length === 0 && !/^F([1-9]|1[0-2])$/.test(mainKey)) {
    return null
  }

  parts.push(mainKey)
  return parts.join('+')
}

async function applyBossKey(accelerator: string, enabled = store.bossKey.enabled): Promise<void> {
  const res = await store.saveBossKeyConfig({ enabled, accelerator })
  if (res.ok) {
    bossKeyFeedbackOk.value = true
    bossKeyFeedback.value = enabled
      ? `老板键已生效：${res.config.accelerator}（全局可用）`
      : '老板键已关闭'
  } else {
    bossKeyFeedbackOk.value = false
    bossKeyFeedback.value = res.error || '快捷键设置失败'
  }
}

function handleRecordKeydown(e: KeyboardEvent): void {
  if (!isRecordingKey.value) return
  e.preventDefault()
  e.stopPropagation()

  if (e.key === 'Escape') {
    stopRecording()
    return
  }

  const acc = mapEventToAccelerator(e)
  if (!acc) {
    bossKeyFeedbackOk.value = false
    bossKeyFeedback.value = '请按下组合键（如 Alt+Q、Ctrl+Shift+H）或功能键 F1–F12'
    return
  }

  stopRecording()
  void applyBossKey(acc, true)
}

function startRecording(): void {
  isRecordingKey.value = true
  bossKeyFeedback.value = ''
  window.addEventListener('keydown', handleRecordKeydown, true)
}

function stopRecording(): void {
  isRecordingKey.value = false
  window.removeEventListener('keydown', handleRecordKeydown, true)
}

async function handleToggleBossKeyEnabled(): Promise<void> {
  await applyBossKey(store.bossKey.accelerator || 'Alt+Q', !store.bossKey.enabled)
}

async function handleSelectPreset(acc: string): Promise<void> {
  stopRecording()
  await applyBossKey(acc, true)
}

async function handleTestHide(): Promise<void> {
  stopRecording()
  await store.triggerBossKey()
}

watch(
  () => store.settingsModalOpen,
  (open) => {
    if (open) {
      disguiseDraft.value = store.preferences.disguiseTitle || '文档阅读器'
    } else {
      stopRecording()
      bossKeyFeedback.value = ''
    }
  }
)

onUnmounted(() => {
  stopRecording()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="store.settingsModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      @click.self="closeModal"
    >
      <div
        class="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-lindo-border bg-lindo-card text-zinc-900 shadow-2xl dark:text-zinc-100"
      >
        <!-- Header -->
        <div class="flex shrink-0 items-center justify-between border-b border-lindo-border px-5 py-3.5">
          <div class="flex items-center gap-2.5">
            <img :src="logoPng" alt="烧饼社区" class="h-7 w-7 rounded-lg shadow-sm" />
            <div>
              <h2 class="text-sm font-bold leading-tight">烧饼社区 · 设置与外观</h2>
              <p class="text-[11px] text-zinc-400">PureSB 主题 · 常规体验 · 新帖雷达 · 老板键 2.0 · 自动更新</p>
            </div>
          </div>
          <button
            class="rounded-lg p-1.5 text-zinc-400 transition hover:bg-lindo-hover hover:text-zinc-900 dark:hover:text-zinc-100"
            @click="closeModal"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <!-- Tabs -->
        <div class="flex shrink-0 gap-1 border-b border-lindo-border bg-lindo-rail/60 px-4 py-2 overflow-x-auto">
          <button
            class="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
            :class="
              store.settingsModalTab === 'theme'
                ? 'bg-lindo-accentSoft text-lindo-accent'
                : 'text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400'
            "
            @click="store.settingsModalTab = 'theme'"
          >
            <Palette class="h-3.5 w-3.5" />
            <span>PureSB 主题</span>
          </button>

          <button
            class="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
            :class="
              store.settingsModalTab === 'general'
                ? 'bg-lindo-accentSoft text-lindo-accent'
                : 'text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400'
            "
            @click="store.settingsModalTab = 'general'"
          >
            <SlidersHorizontal class="h-3.5 w-3.5" />
            <span>常规体验</span>
          </button>

          <button
            class="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
            :class="
              store.settingsModalTab === 'radar'
                ? 'bg-lindo-accentSoft text-lindo-accent'
                : 'text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400'
            "
            @click="store.settingsModalTab = 'radar'"
          >
            <Radar class="h-3.5 w-3.5" />
            <span>新帖雷达</span>
            <span v-if="store.radarConfig.enabled" class="h-2 w-2 rounded-full bg-emerald-400" />
          </button>

          <button
            class="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
            :class="
              store.settingsModalTab === 'bosskey'
                ? 'bg-lindo-accentSoft text-lindo-accent'
                : 'text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400'
            "
            @click="store.settingsModalTab = 'bosskey'"
          >
            <Keyboard class="h-3.5 w-3.5" />
            <span>摸鱼 / 老板键</span>
          </button>

          <button
            class="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
            :class="
              store.settingsModalTab === 'update'
                ? 'bg-lindo-accentSoft text-lindo-accent'
                : 'text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400'
            "
            @click="store.settingsModalTab = 'update'"
          >
            <DownloadCloud class="h-3.5 w-3.5" />
            <span>更新 (v{{ store.appVersion }})</span>
            <span v-if="store.hasUpdateReady" class="h-2 w-2 rounded-full bg-emerald-400" />
          </button>
        </div>

        <!-- Scrollable Body -->
        <div class="flex-1 overflow-y-auto">
          <!-- Tab 1: PureSB Theme Switcher -->
          <div v-if="store.settingsModalTab === 'theme'" class="space-y-4 p-5">
            <div class="flex items-center justify-between">
              <div>
                <div class="text-xs font-semibold">深浅色外观</div>
                <div class="text-[11px] text-zinc-400">
                  {{
                    store.currentSkinDef.darkOnly
                      ? `「${store.currentSkinDef.name}」为纯正暗黑主题`
                      : '支持浅色与深色实时无刷新切换'
                  }}
                </div>
              </div>
              <div class="flex rounded-xl border border-lindo-border bg-lindo-rail p-0.5">
                <button
                  class="flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium transition"
                  :disabled="store.currentSkinDef.darkOnly"
                  :class="[
                    store.effectiveTheme === 'light'
                      ? 'bg-lindo-accent text-lindo-accentFg shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400',
                    store.currentSkinDef.darkOnly ? 'cursor-not-allowed opacity-40' : ''
                  ]"
                  @click="store.setTheme('light')"
                >
                  <Sun class="h-3.5 w-3.5" />
                  <span>浅色</span>
                </button>
                <button
                  class="flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-medium transition"
                  :class="
                    store.effectiveTheme === 'dark'
                      ? 'bg-lindo-accent text-lindo-accentFg shadow-sm'
                      : 'text-zinc-500 dark:text-zinc-400'
                  "
                  @click="store.setTheme('dark')"
                >
                  <Moon class="h-3.5 w-3.5" />
                  <span>深色</span>
                </button>
              </div>
            </div>

            <div>
              <div class="mb-2 flex items-center justify-between">
                <span class="text-xs font-semibold">主题皮肤（原生 + PureSB 6 套）</span>
                <span class="text-[11px] text-zinc-400">来源：sunshineBoy-code/PureSB</span>
              </div>

              <div class="grid grid-cols-2 gap-2.5">
                <button
                  v-for="item in PURESB_SKINS"
                  :key="item.id"
                  class="group relative flex items-center gap-3 rounded-xl border p-2.5 text-left transition"
                  :class="
                    store.skin === item.id
                      ? 'border-lindo-accent bg-lindo-accentSoft'
                      : 'border-lindo-border bg-lindo-rail/60 hover:border-lindo-accent/40 hover:bg-lindo-hover'
                  "
                  @click="store.setSkin(item.id)"
                >
                  <span
                    class="h-9 w-9 shrink-0 rounded-lg shadow-inner ring-1 ring-black/10"
                    :style="{ background: item.swatch }"
                  />
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5">
                      <span class="truncate text-xs font-bold">{{ item.name }}</span>
                      <span
                        v-if="item.darkOnly"
                        class="rounded bg-zinc-500/20 px-1 py-0.5 text-[9px] text-zinc-400"
                      >
                        暗黑
                      </span>
                    </div>
                    <p class="mt-0.5 truncate text-[10.5px] text-zinc-400">{{ item.desc }}</p>
                  </div>
                  <span
                    v-if="store.skin === item.id"
                    class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lindo-accent text-lindo-accentFg"
                  >
                    <Check class="h-3 w-3" />
                  </span>
                </button>
              </div>
            </div>
          </div>

          <!-- Tab 2: General Experience & Stability -->
          <div v-else-if="store.settingsModalTab === 'general'" class="space-y-3 p-5 text-xs">
            <!-- Page Zoom -->
            <div class="flex items-center justify-between rounded-xl border border-lindo-border bg-lindo-rail/50 p-3.5">
              <div>
                <div class="font-semibold">页面显示缩放</div>
                <div class="mt-0.5 text-[11px] text-zinc-400">
                  也支持 Ctrl + 滚轮 / Ctrl + 加减号 / Ctrl + 0 快捷调节
                </div>
              </div>
              <div class="flex items-center gap-1">
                <button
                  class="flex h-7 w-7 items-center justify-center rounded-lg border border-lindo-border bg-lindo-card hover:border-lindo-accent"
                  @click="store.zoomOut()"
                >
                  <Minus class="h-3.5 w-3.5" />
                </button>
                <button
                  class="min-w-[52px] rounded-lg border border-lindo-border bg-lindo-card px-2 py-1 font-mono text-xs font-bold text-lindo-accent"
                  title="点击恢复 100%"
                  @click="store.resetZoom()"
                >
                  {{ Math.round(store.zoomFactor * 100) }}%
                </button>
                <button
                  class="flex h-7 w-7 items-center justify-center rounded-lg border border-lindo-border bg-lindo-card hover:border-lindo-accent"
                  @click="store.zoomIn()"
                >
                  <Plus class="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <!-- Close to Tray -->
            <div class="flex items-center justify-between rounded-xl border border-lindo-border bg-lindo-rail/50 p-3.5">
              <div>
                <div class="font-semibold">点关闭按钮时最小化到托盘</div>
                <div class="mt-0.5 text-[11px] text-zinc-400">
                  开启后点右上角 × 仅隐藏到右下角托盘继续接收通知，彻底退出请右键托盘图标
                </div>
              </div>
              <button
                class="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                :class="store.preferences.closeToTray ? 'bg-lindo-accent' : 'bg-zinc-500/40'"
                @click="store.updatePreferences({ closeToTray: !store.preferences.closeToTray })"
              >
                <span
                  class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                  :class="store.preferences.closeToTray ? 'left-[22px]' : 'left-0.5'"
                />
              </button>
            </div>

            <!-- Desktop Notifications -->
            <div class="flex items-center justify-between rounded-xl border border-lindo-border bg-lindo-rail/50 p-3.5">
              <div>
                <div class="font-semibold">新消息 Windows 桌面提醒</div>
                <div class="mt-0.5 text-[11px] text-zinc-400">
                  后台检测到新通知或回复时弹出系统提醒，点击通知直达「我的通知」
                </div>
              </div>
              <button
                class="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                :class="store.preferences.desktopNotifications ? 'bg-lindo-accent' : 'bg-zinc-500/40'"
                @click="
                  store.updatePreferences({
                    desktopNotifications: !store.preferences.desktopNotifications
                  })
                "
              >
                <span
                  class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                  :class="store.preferences.desktopNotifications ? 'left-[22px]' : 'left-0.5'"
                />
              </button>
            </div>

            <!-- Restore Tabs -->
            <div class="flex items-center justify-between rounded-xl border border-lindo-border bg-lindo-rail/50 p-3.5">
              <div>
                <div class="font-semibold">启动时恢复上次未关闭的标签页</div>
                <div class="mt-0.5 text-[11px] text-zinc-400">
                  自动记住右侧打开的帖子标签，下次启动无缝继续阅读
                </div>
              </div>
              <button
                class="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                :class="store.restoreTabs ? 'bg-lindo-accent' : 'bg-zinc-500/40'"
                @click="store.toggleRestoreTabs()"
              >
                <span
                  class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                  :class="store.restoreTabs ? 'left-[22px]' : 'left-0.5'"
                />
              </button>
            </div>

            <!-- Auto Start on Windows Login -->
            <div class="flex items-center justify-between rounded-xl border border-lindo-border bg-lindo-rail/50 p-3.5">
              <div>
                <div class="font-semibold">Windows 开机自动启动</div>
                <div class="mt-0.5 text-[11px] text-zinc-400">
                  系统登录时自动运行烧饼社区客户端（正式安装版生效）
                </div>
              </div>
              <button
                class="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                :class="store.preferences.openAtLogin ? 'bg-lindo-accent' : 'bg-zinc-500/40'"
                @click="store.updatePreferences({ openAtLogin: !store.preferences.openAtLogin })"
              >
                <span
                  class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                  :class="store.preferences.openAtLogin ? 'left-[22px]' : 'left-0.5'"
                />
              </button>
            </div>

            <!-- Background Tab Auto-Sleep (RAM Saver) -->
            <div class="space-y-2.5 rounded-xl border border-lindo-border bg-lindo-rail/50 p-3.5">
              <div class="flex items-center justify-between gap-3">
                <div>
                  <div class="flex items-center gap-1.5 font-semibold">
                    <MoonStar class="h-3.5 w-3.5 text-lindo-accent" />
                    <span>后台标签自动休眠（省内存）</span>
                  </div>
                  <div class="mt-0.5 text-[11px] text-zinc-400">
                    长时间未切回的非固定标签将自动卸载渲染进程释放内存，点回去瞬间唤醒
                  </div>
                </div>
                <button
                  class="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                  :class="store.preferences.tabSleepEnabled ? 'bg-lindo-accent' : 'bg-zinc-500/40'"
                  @click="
                    store.updatePreferences({
                      tabSleepEnabled: !store.preferences.tabSleepEnabled
                    })
                  "
                >
                  <span
                    class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                    :class="store.preferences.tabSleepEnabled ? 'left-[22px]' : 'left-0.5'"
                  />
                </button>
              </div>
              <div v-if="store.preferences.tabSleepEnabled" class="flex items-center gap-1.5 pt-0.5">
                <span class="text-[11px] text-zinc-400">闲置休眠时长：</span>
                <button
                  v-for="mins in SLEEP_MINUTE_OPTIONS"
                  :key="mins"
                  class="rounded-lg border px-2 py-0.5 text-[11px] font-medium transition"
                  :class="
                    store.preferences.tabSleepMinutes === mins
                      ? 'border-lindo-accent bg-lindo-accentSoft text-lindo-accent'
                      : 'border-lindo-border bg-lindo-card text-zinc-500 hover:border-lindo-accent/40'
                  "
                  @click="store.updatePreferences({ tabSleepMinutes: mins })"
                >
                  {{ mins }} 分钟
                </button>
              </div>
            </div>

            <!-- GPU Compatibility Mode & Crash Logs -->
            <div class="space-y-2.5 rounded-xl border border-lindo-border bg-lindo-rail/50 p-3.5">
              <div class="flex items-center justify-between gap-3">
                <div>
                  <div class="font-semibold">显卡兼容模式（防闪退）</div>
                  <div class="mt-0.5 text-[11px] text-zinc-400">
                    老显卡驱动 / 远程桌面若出现闪退，开启后改用软件渲染（重启生效）
                  </div>
                </div>
                <button
                  class="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                  :class="
                    store.preferences.disableHardwareAcceleration
                      ? 'bg-lindo-accent'
                      : 'bg-zinc-500/40'
                  "
                  @click="
                    store.updatePreferences({
                      disableHardwareAcceleration: !store.preferences.disableHardwareAcceleration
                    })
                  "
                >
                  <span
                    class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                    :class="
                      store.preferences.disableHardwareAcceleration ? 'left-[22px]' : 'left-0.5'
                    "
                  />
                </button>
              </div>
              <div class="flex items-center justify-between pt-0.5">
                <button
                  class="rounded-lg border border-lindo-border bg-lindo-card px-2.5 py-1 text-[11px] text-zinc-400 transition hover:border-lindo-accent/50 hover:text-lindo-accent"
                  @click="store.openLogDir()"
                >
                  打开崩溃日志目录
                </button>
                <button
                  v-if="store.compatModeChanged"
                  class="rounded-lg bg-lindo-accent px-3 py-1 text-[11px] font-bold text-lindo-accentFg transition hover:opacity-90"
                  @click="store.relaunchApp()"
                >
                  立即重启生效
                </button>
              </div>
            </div>
          </div>

          <!-- Tab 3: Keyword New-Topic Radar -->
          <div v-else-if="store.settingsModalTab === 'radar'" class="space-y-4 p-5 text-xs">
            <div
              class="flex items-center justify-between gap-3 rounded-xl border border-lindo-border bg-lindo-rail/60 p-3.5"
            >
              <div>
                <div class="flex items-center gap-1.5 font-bold">
                  <Radar class="h-3.5 w-3.5 text-lindo-accent" />
                  <span>启用关键词新帖雷达</span>
                </div>
                <div class="mt-0.5 text-[11px] text-zinc-400">
                  后台定时静默扫描最新帖子，命中关键词后弹出 Windows 系统通知，点击直达右屏
                </div>
              </div>
              <button
                class="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                :class="store.radarConfig.enabled ? 'bg-lindo-accent' : 'bg-zinc-500/40'"
                @click="handleToggleRadar"
              >
                <span
                  class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                  :class="store.radarConfig.enabled ? 'left-[22px]' : 'left-0.5'"
                />
              </button>
            </div>

            <!-- Scan Interval & Manual Scan -->
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <span class="font-semibold">扫描频率：</span>
                <button
                  v-for="mins in RADAR_INTERVALS"
                  :key="mins"
                  class="rounded-lg border px-2.5 py-1 text-[11px] font-medium transition"
                  :class="
                    store.radarConfig.intervalMinutes === mins
                      ? 'border-lindo-accent bg-lindo-accentSoft text-lindo-accent'
                      : 'border-lindo-border bg-lindo-rail/60 text-zinc-500 hover:border-lindo-accent/40'
                  "
                  @click="handleRadarIntervalChange(mins)"
                >
                  每 {{ mins }} 分钟
                </button>
              </div>
              <button
                class="flex items-center gap-1.5 rounded-xl bg-lindo-accent px-3 py-1.5 text-[11px] font-bold text-lindo-accentFg transition hover:opacity-90 disabled:opacity-50"
                :disabled="store.radarScanning || store.radarConfig.keywords.length === 0"
                @click="store.scanRadarNow()"
              >
                <RefreshCw class="h-3 w-3" :class="{ 'animate-spin': store.radarScanning }" />
                <span>{{ store.radarScanning ? '扫描中...' : '立即扫描' }}</span>
              </button>
            </div>

            <!-- Keyword Chips + Input -->
            <div class="space-y-2 rounded-xl border border-lindo-border bg-lindo-rail/40 p-3.5">
              <div class="flex items-center justify-between">
                <span class="font-semibold">监控关键词（{{ store.radarConfig.keywords.length }}）</span>
                <span class="text-[11px] text-zinc-400">不区分大小写，支持标题与标签词</span>
              </div>

              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="kw in store.radarConfig.keywords"
                  :key="kw"
                  class="inline-flex items-center gap-1 rounded-full border border-lindo-accent/30 bg-lindo-accentSoft px-2.5 py-1 text-[11px] font-semibold text-lindo-accent"
                >
                  <span>{{ kw }}</span>
                  <button
                    class="rounded-full p-0.5 hover:bg-lindo-accent/20"
                    @click="handleRemoveRadarKeyword(kw)"
                  >
                    <X class="h-2.5 w-2.5" />
                  </button>
                </span>
                <span
                  v-if="store.radarConfig.keywords.length === 0"
                  class="text-[11px] text-zinc-400"
                >
                  暂无监控词，请在下方添加
                </span>
              </div>

              <div class="flex items-center gap-2 pt-1">
                <input
                  v-model="newRadarKeyword"
                  type="text"
                  placeholder="输入关键词回车添加（如 随机红包、Claude）..."
                  class="flex-1 rounded-xl border border-lindo-border bg-lindo-bg px-3 py-1.5 text-xs outline-none focus:border-lindo-accent"
                  @keydown.enter.prevent="handleAddRadarKeyword()"
                />
                <button
                  class="rounded-xl bg-lindo-accent px-3 py-1.5 text-xs font-bold text-lindo-accentFg transition hover:opacity-90"
                  @click="handleAddRadarKeyword()"
                >
                  + 添加
                </button>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span class="text-[10.5px] text-zinc-400">快捷推荐：</span>
                <button
                  v-for="preset in RADAR_PRESETS"
                  :key="preset"
                  class="rounded-md border border-lindo-border bg-lindo-card px-2 py-0.5 text-[10.5px] text-zinc-500 transition hover:border-lindo-accent/50 hover:text-lindo-accent dark:text-zinc-400"
                  @click="handleAddRadarKeyword(preset)"
                >
                  + {{ preset }}
                </button>
              </div>
            </div>

            <!-- Exclude Keywords -->
            <div class="space-y-2 rounded-xl border border-lindo-border bg-lindo-rail/40 p-3.5">
              <div class="flex items-center justify-between">
                <span class="font-semibold">
                  排除关键词（{{ (store.radarConfig.excludeKeywords || []).length }}）
                </span>
                <span class="text-[11px] text-zinc-400">包含任一排除词的帖子将自动跳过</span>
              </div>

              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="kw in store.radarConfig.excludeKeywords || []"
                  :key="kw"
                  class="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-400"
                >
                  <span>{{ kw }}</span>
                  <button
                    class="rounded-full p-0.5 hover:bg-rose-500/20"
                    @click="handleRemoveRadarExclude(kw)"
                  >
                    <X class="h-2.5 w-2.5" />
                  </button>
                </span>
                <span
                  v-if="(store.radarConfig.excludeKeywords || []).length === 0"
                  class="text-[11px] text-zinc-400"
                >
                  未设置排除词（可过滤「求购」「已出」等干扰帖）
                </span>
              </div>

              <div class="flex items-center gap-2 pt-1">
                <input
                  v-model="newRadarExclude"
                  type="text"
                  placeholder="输入排除词回车添加（如 求购、已出）..."
                  class="flex-1 rounded-xl border border-lindo-border bg-lindo-bg px-3 py-1.5 text-xs outline-none focus:border-lindo-accent"
                  @keydown.enter.prevent="handleAddRadarExclude()"
                />
                <button
                  class="rounded-xl border border-lindo-border bg-lindo-card px-3 py-1.5 text-xs font-bold text-zinc-700 transition hover:border-rose-400 hover:text-rose-400 dark:text-zinc-200"
                  @click="handleAddRadarExclude()"
                >
                  + 排除
                </button>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span class="text-[10.5px] text-zinc-400">常用排除：</span>
                <button
                  v-for="preset in RADAR_EXCLUDE_PRESETS"
                  :key="preset"
                  class="rounded-md border border-lindo-border bg-lindo-card px-2 py-0.5 text-[10.5px] text-zinc-500 transition hover:border-rose-400/60 hover:text-rose-400 dark:text-zinc-400"
                  @click="handleAddRadarExclude(preset)"
                >
                  + {{ preset }}
                </button>
              </div>
            </div>

            <!-- Recent Radar Hits -->
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="font-semibold">最近命中记录（{{ store.radarHits.length }}）</span>
                <button
                  v-if="store.radarHits.length > 0"
                  class="flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                  @click="store.clearRadarHits()"
                >
                  <Trash2 class="h-3 w-3" />
                  <span>清空</span>
                </button>
              </div>

              <div
                v-if="store.radarHits.length === 0"
                class="rounded-xl border border-dashed border-lindo-border py-6 text-center text-[11px] text-zinc-400"
              >
                暂无命中记录，开启监控或点击「立即扫描」即可检测最新福利帖
              </div>

              <div v-else class="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                <button
                  v-for="hit in store.radarHits"
                  :key="hit.id"
                  class="group flex w-full items-center justify-between gap-2 rounded-xl border border-lindo-border bg-lindo-rail/50 px-3 py-2 text-left transition hover:border-lindo-accent/50 hover:bg-lindo-hover"
                  @click="handleOpenRadarHit(hit.title, hit.topicUrl)"
                >
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5">
                      <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      <span class="rounded bg-lindo-accentSoft px-1.5 py-0.5 text-[10px] font-bold text-lindo-accent">
                        {{ hit.keyword }}
                      </span>
                      <span class="text-[10px] text-zinc-400">
                        {{ formatRelativeTime(hit.matchedAt) }}
                      </span>
                    </div>
                    <div class="mt-1 truncate text-xs font-medium text-zinc-800 dark:text-zinc-200">
                      {{ hit.title }}
                    </div>
                  </div>
                  <ChevronRight class="h-3.5 w-3.5 shrink-0 text-zinc-400 group-hover:text-lindo-accent" />
                </button>
              </div>
            </div>
          </div>

          <!-- Tab 4: Customizable Global Boss Key & Stealth 2.0 -->
          <div v-else-if="store.settingsModalTab === 'bosskey'" class="space-y-4 p-5">
            <div
              class="flex items-center justify-between rounded-xl border border-lindo-border bg-lindo-rail/60 p-3.5"
            >
              <div>
                <div class="text-xs font-bold">启用全局老板键</div>
                <div class="mt-0.5 text-[11px] text-zinc-400">
                  一键瞬间隐藏窗口与任务栏图标并静音，再按一次立即恢复（右下角托盘也可恢复）
                </div>
              </div>
              <button
                class="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                :class="store.bossKey.enabled ? 'bg-lindo-accent' : 'bg-zinc-500/40'"
                @click="handleToggleBossKeyEnabled"
              >
                <span
                  class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                  :class="store.bossKey.enabled ? 'left-[22px]' : 'left-0.5'"
                />
              </button>
            </div>

            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold">自定义快捷键</span>
                <span class="text-[11px] text-zinc-400">支持任意组合键或 F1–F12</span>
              </div>

              <div class="flex items-center gap-2">
                <button
                  class="flex flex-1 items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition"
                  :class="
                    isRecordingKey
                      ? 'border-lindo-accent bg-lindo-accentSoft ring-2 ring-lindo-accent/30'
                      : 'border-lindo-border bg-lindo-rail/70 hover:border-lindo-accent/50'
                  "
                  @click="isRecordingKey ? stopRecording() : startRecording()"
                >
                  <span
                    class="text-xs font-medium"
                    :class="isRecordingKey ? 'text-lindo-accent' : 'text-zinc-400'"
                  >
                    {{
                      isRecordingKey
                        ? '请直接按下新的快捷键组合（按 Esc 取消）...'
                        : '点击此处录制新快捷键'
                    }}
                  </span>
                  <kbd
                    class="rounded-lg border border-lindo-border bg-lindo-card px-2.5 py-1 font-mono text-xs font-bold text-lindo-accent"
                  >
                    {{ isRecordingKey ? '等待按键...' : store.bossKey.accelerator || '未设置' }}
                  </kbd>
                </button>

                <button
                  class="flex shrink-0 items-center gap-1.5 rounded-xl border border-lindo-border bg-lindo-rail px-3 py-2.5 text-xs font-medium transition hover:border-lindo-accent/50 hover:text-lindo-accent"
                  title="立刻测试老板键效果"
                  @click="handleTestHide"
                >
                  <EyeOff class="h-3.5 w-3.5" />
                  <span>测试隐藏</span>
                </button>
              </div>

              <p
                v-if="bossKeyFeedback"
                class="text-[11px] font-medium"
                :class="bossKeyFeedbackOk ? 'text-emerald-500' : 'text-rose-400'"
              >
                {{ bossKeyFeedback }}
              </p>
            </div>

            <div class="space-y-2">
              <div class="text-xs font-semibold">常用推荐方案（点击即切换）</div>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="preset in BOSS_KEY_PRESETS"
                  :key="preset"
                  class="rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition"
                  :class="
                    store.bossKey.accelerator === preset && store.bossKey.enabled
                      ? 'border-lindo-accent bg-lindo-accentSoft text-lindo-accent'
                      : 'border-lindo-border bg-lindo-rail/60 text-zinc-500 hover:border-lindo-accent/40 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100'
                  "
                  @click="handleSelectPreset(preset)"
                >
                  {{ preset }}
                </button>
              </div>
            </div>

            <div class="h-[1px] bg-lindo-border" />

            <!-- Stealth 2.0: Window Opacity Slider -->
            <div class="space-y-2.5 rounded-xl border border-lindo-border bg-lindo-rail/50 p-3.5 text-xs">
              <div class="flex items-center justify-between">
                <div>
                  <div class="font-bold">窗口透明度调节（半透明摸鱼）</div>
                  <div class="mt-0.5 text-[11px] text-zinc-400">
                    支持 45%–100% 实时调节，叠放在文档或 IDE 上方更隐蔽
                  </div>
                </div>
                <span class="rounded-lg bg-lindo-accentSoft px-2 py-0.5 font-mono text-xs font-bold text-lindo-accent">
                  {{ Math.round((store.preferences.windowOpacity ?? 1) * 100) }}%
                </span>
              </div>

              <input
                type="range"
                min="0.45"
                max="1"
                step="0.01"
                :value="store.preferences.windowOpacity ?? 1"
                class="h-1.5 w-full cursor-pointer accent-[var(--shell-accent)]"
                @input="handleOpacityInput"
              />

              <div class="flex items-center gap-1.5">
                <button
                  v-for="op in OPACITY_PRESETS"
                  :key="op"
                  class="rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition"
                  :class="
                    Math.abs((store.preferences.windowOpacity ?? 1) - op) < 0.02
                      ? 'border-lindo-accent bg-lindo-accentSoft text-lindo-accent'
                      : 'border-lindo-border bg-lindo-card text-zinc-500 hover:border-lindo-accent/40'
                  "
                  @click="store.updatePreferences({ windowOpacity: op })"
                >
                  {{ Math.round(op * 100) }}%
                </button>
              </div>
            </div>

            <!-- Stealth 2.0: Taskbar & Tray Title Disguise -->
            <div class="space-y-2.5 rounded-xl border border-lindo-border bg-lindo-rail/50 p-3.5 text-xs">
              <div class="flex items-center justify-between gap-3">
                <div>
                  <div class="flex items-center gap-1.5 font-bold">
                    <Shield class="h-3.5 w-3.5 text-lindo-accent" />
                    <span>任务栏与托盘名称伪装</span>
                  </div>
                  <div class="mt-0.5 text-[11px] text-zinc-400">
                    开启后将窗口标题、系统托盘提示和通知来源伪装为普通办公软件名
                  </div>
                </div>
                <button
                  class="relative h-6 w-11 shrink-0 rounded-full transition-colors"
                  :class="store.preferences.disguiseEnabled ? 'bg-lindo-accent' : 'bg-zinc-500/40'"
                  @click="
                    store.updatePreferences({
                      disguiseEnabled: !store.preferences.disguiseEnabled
                    })
                  "
                >
                  <span
                    class="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform"
                    :class="store.preferences.disguiseEnabled ? 'left-[22px]' : 'left-0.5'"
                  />
                </button>
              </div>

              <div class="flex items-center gap-2">
                <input
                  v-model="disguiseDraft"
                  type="text"
                  maxlength="32"
                  placeholder="输入伪装标题（如 文档阅读器）..."
                  class="flex-1 rounded-xl border border-lindo-border bg-lindo-bg px-3 py-1.5 text-xs outline-none focus:border-lindo-accent"
                  @keydown.enter.prevent="handleSaveDisguiseTitle()"
                />
                <button
                  class="rounded-xl bg-lindo-accent px-3 py-1.5 text-xs font-bold text-lindo-accentFg transition hover:opacity-90"
                  @click="handleSaveDisguiseTitle()"
                >
                  应用
                </button>
              </div>

              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="name in DISGUISE_PRESETS"
                  :key="name"
                  class="rounded-lg border px-2.5 py-1 text-[11px] font-medium transition"
                  :class="
                    store.preferences.disguiseEnabled && store.preferences.disguiseTitle === name
                      ? 'border-lindo-accent bg-lindo-accentSoft text-lindo-accent'
                      : 'border-lindo-border bg-lindo-card text-zinc-500 hover:border-lindo-accent/40'
                  "
                  @click="handleSaveDisguiseTitle(name)"
                >
                  {{ name }}
                </button>
              </div>
            </div>
          </div>

          <!-- Tab 4: Auto-Update -->
          <div v-else class="space-y-4 p-5">
            <div
              class="flex items-center gap-3.5 rounded-xl border border-lindo-border bg-lindo-rail/60 p-4"
            >
              <img :src="logoPng" alt="烧饼社区" class="h-12 w-12 rounded-xl shadow" />
              <div class="min-w-0 flex-1">
                <div class="text-sm font-bold">烧饼社区</div>
                <div class="mt-0.5 text-xs text-zinc-400">
                  当前版本：v{{ store.appVersion }} · 基于 Electron + Vue 3 + PureSB
                </div>
              </div>
              <button
                class="flex items-center gap-1.5 rounded-xl bg-lindo-accent px-3.5 py-2 text-xs font-bold text-lindo-accentFg transition hover:opacity-90 disabled:opacity-50"
                :disabled="
                  store.updateState.status === 'checking' ||
                  store.updateState.status === 'downloading'
                "
                @click="store.checkForUpdates()"
              >
                <RefreshCw
                  class="h-3.5 w-3.5"
                  :class="{ 'animate-spin': store.updateState.status === 'checking' }"
                />
                <span>检查更新</span>
              </button>
            </div>

            <div class="rounded-xl border border-lindo-border bg-lindo-rail/40 p-4 text-xs">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold">更新状态</span>
                <span
                  class="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                  :class="
                    store.updateState.status === 'downloaded'
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : store.updateState.status === 'available'
                        ? 'bg-lindo-accentSoft text-lindo-accent'
                        : store.updateState.status === 'error'
                          ? 'bg-rose-500/20 text-rose-400'
                          : 'bg-zinc-500/15 text-zinc-400'
                  "
                >
                  {{
                    store.updateState.status === 'idle'
                      ? '就绪'
                      : store.updateState.status === 'checking'
                        ? '检查中'
                        : store.updateState.status === 'available'
                          ? `有新版本 v${store.updateState.latestVersion}`
                          : store.updateState.status === 'downloading'
                            ? `下载中 ${store.updateState.percent || 0}%`
                            : store.updateState.status === 'downloaded'
                              ? '已就绪'
                              : store.updateState.status === 'not-available'
                                ? '已是最新'
                                : store.updateState.status === 'dev-mode'
                                  ? '开发模式'
                                  : '检查异常'
                  }}
                </span>
              </div>

              <p class="mt-2 leading-relaxed text-zinc-400">
                {{
                  store.updateState.message ||
                  '启动软件后会自动静默检查 GitHub Releases 最新版本，发现更新后可一键下载并安装。'
                }}
              </p>

              <!-- Rendered Changelog / Release Notes -->
              <div
                v-if="renderedReleaseNotes"
                class="mt-3 max-h-48 overflow-y-auto rounded-xl border border-lindo-border bg-lindo-bg/80 p-3 text-xs leading-relaxed text-zinc-700 dark:text-zinc-200"
              >
                <div class="mb-1.5 flex items-center justify-between text-[11px] font-bold text-lindo-accent">
                  <span>更新日志（v{{ store.updateState.latestVersion || store.appVersion }}）</span>
                </div>
                <div class="release-notes-body space-y-1.5" v-html="renderedReleaseNotes" />
              </div>

              <div v-if="store.updateState.status === 'downloading'" class="mt-3 space-y-1.5">
                <div class="h-2 w-full overflow-hidden rounded-full bg-lindo-hover">
                  <div
                    class="h-full rounded-full bg-lindo-accent transition-all duration-200"
                    :style="{ width: `${store.updateState.percent || 0}%` }"
                  />
                </div>
                <div class="flex justify-between text-[11px] text-zinc-400">
                  <span>{{ store.updateState.percent || 0 }}%</span>
                  <span>{{ formatSpeed(store.updateState.bytesPerSecond) }}</span>
                </div>
              </div>

              <div class="mt-3 flex items-center gap-2">
                <button
                  v-if="store.updateState.status === 'available'"
                  class="flex items-center gap-1.5 rounded-xl bg-lindo-accent px-4 py-2 text-xs font-bold text-lindo-accentFg transition hover:opacity-90"
                  @click="store.downloadUpdate()"
                >
                  <DownloadCloud class="h-3.5 w-3.5" />
                  <span>下载 v{{ store.updateState.latestVersion }}</span>
                </button>

                <button
                  v-if="store.updateState.status === 'downloaded'"
                  class="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400"
                  @click="store.installUpdate()"
                >
                  <RotateCcw class="h-3.5 w-3.5" />
                  <span>立即重启并安装更新</span>
                </button>
              </div>
            </div>

            <div class="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <Sparkles class="h-3.5 w-3.5 text-lindo-accent" />
              <span>GitHub Actions 每次发版会自动生成更新日志并支持客户端差分升级。</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
