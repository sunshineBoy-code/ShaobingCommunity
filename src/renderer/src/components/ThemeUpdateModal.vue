<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import {
  X,
  Palette,
  DownloadCloud,
  RefreshCw,
  Check,
  Sparkles,
  Sun,
  Moon,
  RotateCcw,
  Keyboard,
  EyeOff
} from 'lucide-vue-next'
import { useAppStore } from '../stores/appStore'
import { PURESB_SKINS } from '../data/themes'
import logoPng from '../assets/logo.png'

const store = useAppStore()

const isRecordingKey = ref(false)
const bossKeyFeedback = ref('')
const bossKeyFeedbackOk = ref(true)

const BOSS_KEY_PRESETS = ['Alt+Q', 'Ctrl+Shift+H', 'Alt+W', 'Ctrl+Alt+B', 'F9']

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
  } else if (['Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'Comma', 'Period', 'Slash'].includes(code)) {
    mainKey = e.key.length === 1 ? e.key.toUpperCase() : ''
  } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    mainKey = e.key.replace('Arrow', '')
  } else if (e.key === 'Tab' || e.key === 'Backspace' || e.key === 'Delete' || e.key === 'Insert' || e.key === 'Home' || e.key === 'End') {
    mainKey = e.key
  }

  if (!mainKey) return null
  // Require at least one modifier unless using a Function key (F1-F12)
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
    if (!open) {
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
        class="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-lindo-border bg-lindo-card text-zinc-900 shadow-2xl dark:text-zinc-100"
      >
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-lindo-border px-5 py-3.5">
          <div class="flex items-center gap-2.5">
            <img :src="logoPng" alt="烧饼社区" class="h-7 w-7 rounded-lg shadow-sm" />
            <div>
              <h2 class="text-sm font-bold leading-tight">烧饼社区 · 设置与外观</h2>
              <p class="text-[11px] text-zinc-400">PureSB 主题引擎 · 老板键 · 自动更新</p>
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
        <div class="flex gap-1.5 border-b border-lindo-border bg-lindo-rail/60 px-5 py-2">
          <button
            class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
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
            class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
            :class="
              store.settingsModalTab === 'bosskey'
                ? 'bg-lindo-accentSoft text-lindo-accent'
                : 'text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400'
            "
            @click="store.settingsModalTab = 'bosskey'"
          >
            <Keyboard class="h-3.5 w-3.5" />
            <span>老板键</span>
          </button>

          <button
            class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
            :class="
              store.settingsModalTab === 'update'
                ? 'bg-lindo-accentSoft text-lindo-accent'
                : 'text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400'
            "
            @click="store.settingsModalTab = 'update'"
          >
            <DownloadCloud class="h-3.5 w-3.5" />
            <span>检查更新 (v{{ store.appVersion }})</span>
            <span
              v-if="store.hasUpdateReady"
              class="h-2 w-2 rounded-full bg-emerald-400"
            />
          </button>
        </div>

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

        <!-- Tab 2: Customizable Global Boss Key -->
        <div v-else-if="store.settingsModalTab === 'bosskey'" class="space-y-4 p-5">
          <!-- Enable Switch -->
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

          <!-- Interactive Key Recorder -->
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
                <span class="text-xs font-medium" :class="isRecordingKey ? 'text-lindo-accent' : 'text-zinc-400'">
                  {{ isRecordingKey ? '请直接按下新的快捷键组合（按 Esc 取消）...' : '点击此处录制新快捷键' }}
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

          <!-- Quick Presets -->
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
        </div>

        <!-- Tab 3: Auto-Update -->
        <div v-else class="space-y-4 p-5">
          <div class="flex items-center gap-3.5 rounded-xl border border-lindo-border bg-lindo-rail/60 p-4">
            <img :src="logoPng" alt="烧饼社区" class="h-12 w-12 rounded-xl shadow" />
            <div class="min-w-0 flex-1">
              <div class="text-sm font-bold">烧饼社区</div>
              <div class="mt-0.5 text-xs text-zinc-400">
                当前版本：v{{ store.appVersion }} · 基于 Electron + Vue 3 + PureSB
              </div>
            </div>
            <button
              class="flex items-center gap-1.5 rounded-xl bg-lindo-accent px-3.5 py-2 text-xs font-bold text-lindo-accentFg transition hover:opacity-90 disabled:opacity-50"
              :disabled="store.updateState.status === 'checking' || store.updateState.status === 'downloading'"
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
            <span>发布新版本时，在 GitHub Releases 上传 .exe 与 latest.yml 即可自动推送更新。</span>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
