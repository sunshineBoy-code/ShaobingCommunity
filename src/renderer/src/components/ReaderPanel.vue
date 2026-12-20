<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import {
  X,
  Plus,
  RefreshCw,
  FileText,
  ArrowUpRight,
  Minus,
  Square,
  ArrowLeft,
  LogIn,
  User,
  Bell,
  Mail,
  Palette,
  DownloadCloud,
  Copy,
  ArrowLeftToLine,
  ArrowRightToLine,
  Trash2,
  XCircle,
  Sparkles
} from 'lucide-vue-next'
import { useAppStore, LINUXSB_HOME } from '../stores/appStore'
import { buildPurifyCss, buildPurifyScript } from '../utils/sitePurifier'
import logoPng from '../assets/logo.png'

const store = useAppStore()
const webviewMap = new Map<string, any>()
const cssKeyMap = new Map<string, string>()
const maskingTabs = reactive<Record<string, boolean>>({})

interface TabContextMenuState {
  open: boolean
  x: number
  y: number
  targetKey: string | null
}

const contextMenu = reactive<TabContextMenuState>({
  open: false,
  x: 0,
  y: 0,
  targetKey: null
})
const copyToast = ref(false)

const currentUrl = computed(() => store.activeTab?.url || LINUXSB_HOME)

const contextTargetIndex = computed(() => {
  if (!contextMenu.targetKey) return -1
  return store.tabs.findIndex((t) => t.key === contextMenu.targetKey)
})
const canCloseLeft = computed(() => contextTargetIndex.value > 0)
const canCloseRight = computed(
  () => contextTargetIndex.value !== -1 && contextTargetIndex.value < store.tabs.length - 1
)
const canCloseOthers = computed(() => contextTargetIndex.value !== -1 && store.tabs.length > 1)

function openTabContextMenu(e: MouseEvent, key: string | null): void {
  if (store.tabs.length === 0) return
  const menuW = 176
  const menuH = key ? 250 : 60
  const x = Math.min(e.clientX, window.innerWidth - menuW - 8)
  const y = Math.min(e.clientY, window.innerHeight - menuH - 8)
  contextMenu.x = Math.max(8, x)
  contextMenu.y = Math.max(8, y)
  contextMenu.targetKey = key
  contextMenu.open = true
}

function closeContextMenu(): void {
  contextMenu.open = false
  contextMenu.targetKey = null
}

function handleCtxReload(): void {
  const key = contextMenu.targetKey
  closeContextMenu()
  if (!key) return
  maskingTabs[key] = true
  webviewMap.get(key)?.reload?.()
}

async function handleCtxCopyUrl(): Promise<void> {
  const key = contextMenu.targetKey
  closeContextMenu()
  if (!key) return
  const tab = store.tabs.find((t) => t.key === key)
  if (!tab?.url) return
  try {
    await navigator.clipboard.writeText(tab.url)
    copyToast.value = true
    window.setTimeout(() => {
      copyToast.value = false
    }, 1600)
  } catch {
    // ignore clipboard errors
  }
}

function handleCtxCloseCurrent(): void {
  const key = contextMenu.targetKey
  closeContextMenu()
  if (key) store.closeTab(key)
}

function handleCtxCloseLeft(): void {
  const key = contextMenu.targetKey
  closeContextMenu()
  if (key) store.closeLeftTabs(key)
}

function handleCtxCloseRight(): void {
  const key = contextMenu.targetKey
  closeContextMenu()
  if (key) store.closeRightTabs(key)
}

function handleCtxCloseOthers(): void {
  const key = contextMenu.targetKey
  closeContextMenu()
  if (key) store.closeOtherTabs(key)
}

function handleCtxCloseAll(): void {
  closeContextMenu()
  store.closeAllTabs()
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && contextMenu.open) {
    closeContextMenu()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

function getPaneModeForTab(key: string): 'reader' | 'promos' {
  const tab = store.tabs.find((t) => t.key === key)
  return tab?.isPromos ? 'promos' : 'reader'
}

async function purifyWebview(key: string, el: any, replaceOldCss = false): Promise<void> {
  if (!el) return
  const paneMode = getPaneModeForTab(key)
  try {
    if (replaceOldCss) {
      const oldKey = cssKeyMap.get(key)
      if (oldKey) {
        await el.removeInsertedCSS?.(oldKey)
        cssKeyMap.delete(key)
      }
    }
    const nextKey = await el.insertCSS(buildPurifyCss(paneMode, store.effectiveTheme, store.skin))
    if (nextKey) cssKeyMap.set(key, nextKey)
    await el.executeJavaScript(buildPurifyScript(paneMode, store.effectiveTheme, store.skin))
  } catch {
    // ignore if webview not ready
  }
}

watch(
  [() => store.effectiveTheme, () => store.skin],
  () => {
    for (const [key, el] of webviewMap.entries()) {
      void purifyWebview(key, el, true)
    }
  }
)

watch(
  () => store.zoomFactor,
  (z) => {
    for (const el of webviewMap.values()) {
      try {
        el.setZoomFactor?.(z)
      } catch {
        // ignore
      }
    }
  }
)

function revealTabSoon(key: string): void {
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      maskingTabs[key] = false
    })
  })
}

function bindWebviewRef(key: string, el: any): void {
  if (!el) {
    webviewMap.delete(key)
    cssKeyMap.delete(key)
    delete maskingTabs[key]
    return
  }
  if (webviewMap.get(key) === el) return
  webviewMap.set(key, el)
  maskingTabs[key] = true

  el.addEventListener('will-navigate', () => {
    maskingTabs[key] = true
  })

  el.addEventListener('dom-ready', async () => {
    cssKeyMap.delete(key)
    try {
      el.setZoomFactor?.(store.zoomFactor)
    } catch {
      // ignore
    }
    await purifyWebview(key, el, false)
    revealTabSoon(key)
  })

  el.addEventListener('did-stop-loading', () => {
    revealTabSoon(key)
  })

  el.addEventListener('page-title-updated', (e: any) => {
    const tab = store.tabs.find((t) => t.key === key)
    if (tab?.isPromos) return
    const raw = String(e.title || '')
      .replace(/\s*[-·|]\s*烧饼社区.*$/i, '')
      .replace(/\s*[-·|]\s*LINUX\s*SB.*$/i, '')
      .trim()
    if (raw) {
      store.updateTabMeta(key, { title: raw })
    }
  })

  const onNav = (e: any) => {
    const nextUrl = String(e.url || '')
    if (!nextUrl) return
    store.updateTabMeta(key, { url: nextUrl })

    const tab = store.tabs.find((t) => t.key === key)
    try {
      if (tab?.isLogin && nextUrl.startsWith('https://linux.sb')) {
        const pathname = new URL(nextUrl).pathname
        if (!/^\/(login|signin|register|signup)/i.test(pathname)) {
          void store.refreshAuthStatus()
          store.triggerFeedReload()
          store.closeTab(key)
        }
      }
    } catch {
      // ignore invalid URL
    }
  }

  el.addEventListener('did-navigate', onNav)
  el.addEventListener('did-navigate-in-page', onNav)
}

function getActiveWebview(): any {
  if (!store.activeTabKey) return null
  return webviewMap.get(store.activeTabKey) || null
}

function handleBack(): void {
  if (store.activeTabKey) maskingTabs[store.activeTabKey] = true
  getActiveWebview()?.goBack?.()
}

function handleRefreshActive(): void {
  if (store.activeTabKey) maskingTabs[store.activeTabKey] = true
  getActiveWebview()?.reload?.()
}

function handleOpenExternal(): void {
  void window.shaobing?.openExternal(currentUrl.value)
}

function handleOpenNewTab(): void {
  store.openUrlInReader('烧饼社区', LINUXSB_HOME)
}

function handleMinimize(): void {
  void window.shaobing?.windowMinimize()
}

function handleToggleMaximize(): void {
  void window.shaobing?.windowToggleMaximize()
}

function handleClose(): void {
  void window.shaobing?.windowClose()
}
</script>

<template>
  <section class="relative flex h-full min-w-0 flex-1 flex-col bg-lindo-panel">
    <!-- Clean Multi-Tab Bar + Window Controls -->
    <header
      class="drag-region flex h-11 shrink-0 items-center justify-between border-b border-lindo-border bg-lindo-bg px-2.5"
    >
      <!-- Multi Tabs (Right-click on any tab or empty tab area for batch close menu!) -->
      <div
        class="no-drag flex min-w-0 flex-1 items-center gap-1 overflow-x-auto pr-2"
        @contextmenu.prevent="openTabContextMenu($event, null)"
      >
        <button
          v-for="tab in store.tabs"
          :key="tab.key"
          class="group flex max-w-[220px] shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition"
          :class="
            store.activeTabKey === tab.key
              ? 'border-lindo-border bg-lindo-card font-semibold text-zinc-900 dark:text-zinc-100'
              : 'border-transparent text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400'
          "
          title="右键可关闭左侧 / 右侧 / 全部标签"
          @click="store.activeTabKey = tab.key"
          @contextmenu.prevent.stop="openTabContextMenu($event, tab.key)"
        >
          <LogIn v-if="tab.isLogin" class="h-3.5 w-3.5 shrink-0 text-lindo-accent" />
          <Sparkles v-else-if="tab.isPromos" class="h-3.5 w-3.5 shrink-0 text-amber-500" />
          <FileText v-else class="h-3.5 w-3.5 shrink-0 text-lindo-accent" />
          <span class="truncate">{{ tab.title }}</span>
          <span
            class="ml-0.5 rounded p-0.5 text-zinc-400 opacity-70 hover:bg-lindo-hover hover:text-zinc-900 group-hover:opacity-100 dark:hover:text-zinc-100"
            @click.stop="store.closeTab(tab.key)"
          >
            <X class="h-3 w-3" />
          </span>
        </button>

        <button
          class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-lindo-hover hover:text-lindo-accent"
          title="新建标签"
          @click="handleOpenNewTab"
        >
          <Plus class="h-3.5 w-3.5" />
        </button>
      </div>

      <!-- Compact Action Toolbar + Window Controls -->
      <div class="no-drag flex shrink-0 items-center gap-0.5">
        <button
          v-if="store.zoomFactor !== 1"
          class="mr-0.5 rounded-lg border border-lindo-border bg-lindo-card px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-lindo-accent transition hover:border-lindo-accent"
          title="当前缩放比例（点击恢复 100%，支持 Ctrl+加减号）"
          @click="store.resetZoom()"
        >
          {{ Math.round(store.zoomFactor * 100) }}%
        </button>

        <button
          v-if="store.hasUpdateReady"
          class="mr-1 flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-400 transition hover:bg-emerald-500/25"
          title="有新版本可用"
          @click="store.openSettingsModal('update')"
        >
          <DownloadCloud class="h-3 w-3" />
          <span>{{ store.updateState.status === 'downloaded' ? '重启更新' : '新版本' }}</span>
        </button>

        <button
          v-if="store.activeTab"
          class="rounded-lg p-1.5 text-zinc-500 transition hover:bg-lindo-hover dark:text-zinc-400"
          title="返回上一页"
          @click="handleBack"
        >
          <ArrowLeft class="h-3.5 w-3.5" />
        </button>

        <button
          v-if="store.activeTab"
          class="rounded-lg p-1.5 text-zinc-500 transition hover:bg-lindo-hover dark:text-zinc-400"
          title="刷新当前内容"
          @click="handleRefreshActive"
        >
          <RefreshCw class="h-3.5 w-3.5" />
        </button>

        <button
          class="ml-0.5 flex items-center gap-1 rounded-lg border border-lindo-accent/30 bg-lindo-accentSoft px-2 py-1 text-[11px] font-medium text-lindo-accent transition hover:opacity-90"
          :title="store.authStatus.loggedIn ? '打开个人中心 (/profile)' : '在当前面板内登录账号'"
          @click="store.openProfileCenter()"
        >
          <User v-if="store.authStatus.loggedIn" class="h-3 w-3" />
          <LogIn v-else class="h-3 w-3" />
          <span>{{ store.authStatus.loggedIn ? store.authStatus.username || '个人中心' : '登录' }}</span>
        </button>

        <button
          v-if="store.activeTab"
          class="rounded-lg p-1.5 text-zinc-500 transition hover:bg-lindo-hover hover:text-lindo-accent dark:text-zinc-400"
          title="在浏览器打开"
          @click="handleOpenExternal"
        >
          <ArrowUpRight class="h-3.5 w-3.5" />
        </button>

        <div class="mx-1 h-4 w-[1px] bg-lindo-border" />

        <button
          class="rounded-lg p-1.5 text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400"
          title="最小化"
          @click="handleMinimize"
        >
          <Minus class="h-3.5 w-3.5" />
        </button>
        <button
          class="rounded-lg p-1.5 text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400"
          title="最大化 / 还原"
          @click="handleToggleMaximize"
        >
          <Square class="h-3 w-3" />
        </button>
        <button
          class="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/20 hover:text-rose-400 dark:text-zinc-400"
          title="关闭"
          @click="handleClose"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>
    </header>

    <!-- Sleek Welcome State -->
    <div
      v-if="store.tabs.length === 0"
      class="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <div
        v-if="store.authStatus.loggedIn && store.authStatus.avatar"
        class="h-16 w-16 overflow-hidden rounded-2xl shadow-lg ring-2 ring-lindo-accent/45"
      >
        <img
          :src="store.authStatus.avatar"
          :alt="store.authStatus.username || '用户头像'"
          class="h-full w-full object-cover"
        />
      </div>
      <div v-else class="h-16 w-16 overflow-hidden rounded-2xl shadow-lg">
        <img :src="logoPng" alt="烧饼社区" class="h-full w-full object-cover" />
      </div>

      <div class="space-y-1">
        <h2 class="text-base font-bold text-zinc-900 dark:text-zinc-100">
          {{ store.authStatus.loggedIn && store.authStatus.username ? `欢迎回来，${store.authStatus.username}` : '烧饼社区' }}
        </h2>
        <p class="text-xs text-zinc-500 dark:text-zinc-400">
          点击左侧列表任意帖子在此阅读 · 当前皮肤：{{ store.currentSkinDef.name }}
          <span v-if="store.bossKey.enabled"> · 老板键：{{ store.bossKey.accelerator }}</span>
        </p>
      </div>

      <div class="flex flex-wrap items-center justify-center gap-2.5">
        <template v-if="store.authStatus.loggedIn">
          <button
            class="flex items-center gap-1.5 rounded-xl bg-lindo-accent px-4 py-2 text-xs font-bold text-lindo-accentFg transition hover:opacity-90"
            @click="store.openProfileCenter()"
          >
            <User class="h-3.5 w-3.5" />
            <span>个人中心</span>
          </button>
          <button
            class="flex items-center gap-1.5 rounded-xl border border-lindo-border px-4 py-2 text-xs font-medium text-zinc-700 transition hover:border-lindo-accent/50 hover:text-lindo-accent dark:text-zinc-300"
            @click="store.openNotificationsInline()"
          >
            <Bell class="h-3.5 w-3.5" />
            <span>我的通知</span>
          </button>
          <button
            class="flex items-center gap-1.5 rounded-xl border border-lindo-border px-4 py-2 text-xs font-medium text-zinc-700 transition hover:border-lindo-accent/50 hover:text-lindo-accent dark:text-zinc-300"
            @click="store.openDirectMessagesInline()"
          >
            <Mail class="h-3.5 w-3.5" />
            <span>我的私信</span>
          </button>
        </template>
        <button
          v-else
          class="flex items-center gap-1.5 rounded-xl bg-lindo-accent px-4 py-2 text-xs font-bold text-lindo-accentFg transition hover:opacity-90"
          @click="store.openLoginInline()"
        >
          <LogIn class="h-3.5 w-3.5" />
          <span>登录烧饼账号</span>
        </button>

        <button
          class="flex items-center gap-1.5 rounded-xl border border-lindo-border px-4 py-2 text-xs font-medium text-zinc-700 transition hover:border-lindo-accent/50 hover:text-lindo-accent dark:text-zinc-300"
          @click="store.openSettingsModal('theme')"
        >
          <Palette class="h-3.5 w-3.5" />
          <span>PureSB 主题</span>
        </button>
      </div>
    </div>

    <!-- Multi-Tab Purified Live WebViews -->
    <div v-else class="relative flex-1 overflow-hidden bg-lindo-panel">
      <div
        v-for="tab in store.tabs"
        :key="tab.key"
        v-show="tab.key === store.activeTabKey"
        class="relative h-full w-full"
      >
        <webview
          :ref="(el: unknown) => bindWebviewRef(tab.key, el)"
          :src="tab.url"
          partition="persist:linuxsb"
          class="h-full w-full bg-lindo-panel"
        />
        <div
          class="pointer-events-none absolute inset-0 flex items-center justify-center bg-lindo-panel transition-opacity duration-150"
          :class="maskingTabs[tab.key] ? 'opacity-100' : 'opacity-0'"
        >
          <div class="flex items-center gap-2 text-xs text-zinc-400">
            <RefreshCw class="h-4 w-4 animate-spin text-lindo-accent" />
            <span>加载中...</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Copy URL Toast -->
    <div
      v-if="copyToast"
      class="pointer-events-none absolute bottom-4 right-4 z-30 rounded-xl border border-lindo-border bg-lindo-card px-3 py-1.5 text-xs font-medium text-lindo-accent shadow-lg"
    >
      已复制链接到剪贴板
    </div>

    <!-- Right-Click Tab Context Menu -->
    <Teleport to="body">
      <div
        v-if="contextMenu.open"
        class="fixed inset-0 z-50"
        @click="closeContextMenu"
        @contextmenu.prevent="closeContextMenu"
      >
        <div
          class="fixed z-50 w-44 rounded-xl border border-lindo-border bg-lindo-card/95 p-1 text-xs text-zinc-800 shadow-2xl shadow-black/40 backdrop-blur-xl dark:text-zinc-200"
          :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
          @click.stop
        >
          <template v-if="contextMenu.targetKey">
            <button
              class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-lindo-hover"
              @click="handleCtxReload"
            >
              <RefreshCw class="h-3.5 w-3.5 text-zinc-400" />
              <span>刷新当前标签</span>
            </button>

            <button
              class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-lindo-hover"
              @click="handleCtxCopyUrl"
            >
              <Copy class="h-3.5 w-3.5 text-zinc-400" />
              <span>复制帖子链接</span>
            </button>

            <div class="my-1 h-[1px] bg-lindo-border" />

            <button
              class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-lindo-hover"
              @click="handleCtxCloseCurrent"
            >
              <X class="h-3.5 w-3.5 text-zinc-400" />
              <span>关闭当前标签</span>
            </button>

            <button
              class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition"
              :disabled="!canCloseLeft"
              :class="canCloseLeft ? 'hover:bg-lindo-hover' : 'cursor-not-allowed opacity-40'"
              @click="handleCtxCloseLeft"
            >
              <ArrowLeftToLine class="h-3.5 w-3.5 text-zinc-400" />
              <span>关闭左侧标签</span>
            </button>

            <button
              class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition"
              :disabled="!canCloseRight"
              :class="canCloseRight ? 'hover:bg-lindo-hover' : 'cursor-not-allowed opacity-40'"
              @click="handleCtxCloseRight"
            >
              <ArrowRightToLine class="h-3.5 w-3.5 text-zinc-400" />
              <span>关闭右侧标签</span>
            </button>

            <button
              class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition"
              :disabled="!canCloseOthers"
              :class="canCloseOthers ? 'hover:bg-lindo-hover' : 'cursor-not-allowed opacity-40'"
              @click="handleCtxCloseOthers"
            >
              <XCircle class="h-3.5 w-3.5 text-zinc-400" />
              <span>关闭其他标签</span>
            </button>

            <div class="my-1 h-[1px] bg-lindo-border" />
          </template>

          <button
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-rose-500 transition hover:bg-rose-500/15"
            @click="handleCtxCloseAll"
          >
            <Trash2 class="h-3.5 w-3.5" />
            <span>关闭所有标签</span>
          </button>
        </div>
      </div>
    </Teleport>
  </section>
</template>
