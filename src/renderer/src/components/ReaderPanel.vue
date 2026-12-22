<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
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
  Sparkles,
  Trophy,
  Pin,
  PinOff,
  Moon,
  Search,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  WifiOff,
  MoreHorizontal,
  List
} from 'lucide-vue-next'
import { useAppStore, LINUXSB_HOME } from '../stores/appStore'
import { buildPurifyCss, buildPurifyScript } from '../utils/sitePurifier'
import logoPng from '../assets/logo.png'

const store = useAppStore()
const webviewMap = new Map<string, any>()
const cssKeyMap = new Map<string, string>()
const maskingTabs = reactive<Record<string, boolean>>({})
const failedTabs = reactive<Record<string, string>>({})
const panelRef = ref<HTMLElement | null>(null)
const tabStripRef = ref<HTMLElement | null>(null)
const tabListBtnRef = ref<HTMLElement | null>(null)
const moreBtnRef = ref<HTMLElement | null>(null)
const tabBtnMap = new Map<string, HTMLElement>()
const draggingTabKey = ref<string | null>(null)
const panelWidth = ref(800)
const tabStripWidth = ref(500)
let panelResizeObserver: ResizeObserver | null = null
let themeStaggerTimers: number[] = []

const NARROW_PANEL_BREAKPOINT = 680
const isNarrowPanel = computed(() => panelWidth.value < NARROW_PANEL_BREAKPOINT)

const pinnedTabCount = computed(() => store.tabs.filter((t) => t.pinned).length)
const unpinnedTabCount = computed(() => store.tabs.filter((t) => !t.pinned).length)
const estimatedTabWidth = computed(() => {
  if (unpinnedTabCount.value === 0) return 200
  const pinnedPx = pinnedTabCount.value * (isNarrowPanel.value ? 34 : 112)
  const gaps = Math.max(0, store.tabs.length - 1) * 4
  const avail = Math.max(0, tabStripWidth.value - pinnedPx - gaps)
  return avail / unpinnedTabCount.value
})
const isCompactTabs = computed(() => estimatedTabWidth.value < 120)

const hasUnpinnedTabs = computed(() => store.tabs.some((t) => !t.pinned))
const canCloseOthersFromActive = computed(() => {
  const activeKey = store.activeTabKey
  return Boolean(activeKey) && store.tabs.some((t) => t.key !== activeKey && !t.pinned)
})

const tabListMenu = reactive({ open: false, x: 0, y: 0 })
const moreMenu = reactive({ open: false, x: 0, y: 0 })

// Ctrl+F Find-in-page state
const findOpen = ref(false)
const findQuery = ref('')
const findActiveMatch = ref(0)
const findTotalMatches = ref(0)
const findInputRef = ref<HTMLInputElement | null>(null)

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

function isLeaderboardUrl(url?: string): boolean {
  if (!url) return false
  try {
    const u = new URL(url)
    return u.origin === 'https://linux.sb' && u.pathname.startsWith('/leaderboard')
  } catch {
    return false
  }
}

const contextTargetTab = computed(() =>
  contextMenu.targetKey ? store.tabs.find((t) => t.key === contextMenu.targetKey) || null : null
)
const contextTargetIndex = computed(() => {
  if (!contextMenu.targetKey) return -1
  return store.tabs.findIndex((t) => t.key === contextMenu.targetKey)
})
const canCloseLeft = computed(() => {
  const idx = contextTargetIndex.value
  return idx > 0 && store.tabs.slice(0, idx).some((t) => !t.pinned)
})
const canCloseRight = computed(() => {
  const idx = contextTargetIndex.value
  return idx !== -1 && store.tabs.slice(idx + 1).some((t) => !t.pinned)
})
const canCloseOthers = computed(() => {
  const key = contextMenu.targetKey
  return Boolean(key) && store.tabs.some((t) => t.key !== key && !t.pinned)
})

function openFindBar(): void {
  if (!store.activeTab) return
  findOpen.value = true
  void nextTick(() => {
    findInputRef.value?.focus()
    findInputRef.value?.select()
  })
}

function closeFindBar(): void {
  findOpen.value = false
  findActiveMatch.value = 0
  findTotalMatches.value = 0
  const wv = getActiveWebview()
  try {
    wv?.stopFindInPage?.('clearSelection')
  } catch {
    // ignore
  }
}

function runFind(forward = true, findNext = false): void {
  const wv = getActiveWebview()
  const q = findQuery.value.trim()
  if (!wv) return
  if (!q) {
    findActiveMatch.value = 0
    findTotalMatches.value = 0
    try {
      wv.stopFindInPage?.('clearSelection')
    } catch {
      // ignore
    }
    return
  }
  try {
    wv.findInPage?.(q, { forward, findNext })
  } catch {
    // ignore
  }
}

function handleFindKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault()
    closeFindBar()
  } else if (e.key === 'Enter') {
    e.preventDefault()
    runFind(!e.shiftKey, true)
  }
}

watch(findQuery, () => {
  if (!findOpen.value) return
  runFind(true, false)
})

watch(
  () => store.findInPageTriggerCounter,
  () => {
    openFindBar()
  }
)

watch(
  () => store.activeTabKey,
  (next, prev) => {
    if (prev && webviewMap.has(prev)) {
      try {
        webviewMap.get(prev)?.stopFindInPage?.('clearSelection')
      } catch {
        // ignore
      }
    }
    if (findOpen.value) {
      findActiveMatch.value = 0
      findTotalMatches.value = 0
      if (findQuery.value.trim()) {
        void nextTick(() => runFind(true, false))
      }
    }
    if (next) {
      void nextTick(() => {
        tabBtnMap.get(next)?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'nearest'
        })
      })
    }
  }
)

watch(
  () => store.tabs.length,
  (len) => {
    if (len === 0) {
      tabListMenu.open = false
    }
  }
)

function bindTabBtnRef(key: string, el: unknown): void {
  if (el instanceof HTMLElement) {
    tabBtnMap.set(key, el)
  } else {
    tabBtnMap.delete(key)
  }
}

function closeFloatingPopovers(): void {
  tabListMenu.open = false
  moreMenu.open = false
}

function toggleTabListMenu(): void {
  if (tabListMenu.open) {
    tabListMenu.open = false
    return
  }
  closeContextMenu()
  moreMenu.open = false
  const rect = tabListBtnRef.value?.getBoundingClientRect()
  const menuW = 288
  if (rect) {
    tabListMenu.x = Math.max(8, Math.min(rect.right - menuW, window.innerWidth - menuW - 8))
    tabListMenu.y = rect.bottom + 6
  } else {
    tabListMenu.x = Math.max(8, window.innerWidth - menuW - 12)
    tabListMenu.y = 48
  }
  tabListMenu.open = true
}

function toggleMoreMenu(): void {
  if (moreMenu.open) {
    moreMenu.open = false
    return
  }
  closeContextMenu()
  tabListMenu.open = false
  const rect = moreBtnRef.value?.getBoundingClientRect()
  const menuW = 168
  if (rect) {
    moreMenu.x = Math.max(8, Math.min(rect.right - menuW, window.innerWidth - menuW - 8))
    moreMenu.y = rect.bottom + 6
  } else {
    moreMenu.x = Math.max(8, window.innerWidth - menuW - 12)
    moreMenu.y = 48
  }
  moreMenu.open = true
}

function handleTabListSelect(key: string): void {
  store.activateTab(key)
  tabListMenu.open = false
}

function handleTabListClose(key: string): void {
  store.closeTab(key, true)
  if (store.tabs.length === 0) {
    tabListMenu.open = false
  }
}

function handleTabListCloseOthers(): void {
  if (store.activeTabKey) {
    store.closeOtherTabs(store.activeTabKey)
  }
  tabListMenu.open = false
}

function handleTabListCloseAll(): void {
  store.closeAllTabs()
  tabListMenu.open = false
}

function openTabContextMenu(e: MouseEvent, key: string | null): void {
  if (store.tabs.length === 0 && !store.canReopenClosedTab) return
  closeFloatingPopovers()
  const menuW = 196
  const menuH = key ? 310 : 96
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
  store.activateTab(key)
  maskingTabs[key] = true
  webviewMap.get(key)?.reload?.()
}

function handleCtxTogglePin(): void {
  const key = contextMenu.targetKey
  closeContextMenu()
  if (key) store.togglePinTab(key)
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
  if (key) store.closeTab(key, true)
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

function handleCtxReopenClosed(): void {
  closeContextMenu()
  store.reopenLastClosedTab()
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    if (contextMenu.open) {
      closeContextMenu()
    } else if (tabListMenu.open || moreMenu.open) {
      closeFloatingPopovers()
    } else if (findOpen.value) {
      closeFindBar()
    }
  }
}

function updateContainerWidths(): void {
  if (panelRef.value) {
    panelWidth.value = panelRef.value.clientWidth
  }
  if (tabStripRef.value) {
    tabStripWidth.value = tabStripRef.value.clientWidth
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', closeFloatingPopovers)
  updateContainerWidths()
  if (typeof ResizeObserver !== 'undefined') {
    panelResizeObserver = new ResizeObserver(() => {
      updateContainerWidths()
      if (!isNarrowPanel.value && moreMenu.open) {
        moreMenu.open = false
      }
    })
    if (panelRef.value) panelResizeObserver.observe(panelRef.value)
    if (tabStripRef.value) panelResizeObserver.observe(tabStripRef.value)
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', closeFloatingPopovers)
  panelResizeObserver?.disconnect()
  panelResizeObserver = null
  for (const id of themeStaggerTimers) window.clearTimeout(id)
  themeStaggerTimers = []
})

function handleTabStripWheel(e: WheelEvent): void {
  const el = tabStripRef.value
  if (!el || el.scrollWidth <= el.clientWidth) return
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    e.preventDefault()
    el.scrollLeft += e.deltaY
  }
}

function handleTabDragStart(key: string, e: DragEvent): void {
  draggingTabKey.value = key
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', key)
  }
}

function handleTabDrop(targetKey: string): void {
  if (draggingTabKey.value && draggingTabKey.value !== targetKey) {
    store.reorderTab(draggingTabKey.value, targetKey)
  }
  draggingTabKey.value = null
}

function handleTabDragEnd(): void {
  draggingTabKey.value = null
}

function getPaneModeForTab(key: string): 'reader' | 'promos' {
  const tab = store.tabs.find((t) => t.key === key)
  return tab?.isPromos ? 'promos' : 'reader'
}

const ASSET_SCRAPE_SCRIPT = `
  (function() {
    try {
      const p = location.pathname + location.search;
      if (!/(\\/profile|\\/user\\/|points|shaobing|balance|activity)/i.test(p)) return;
      const text = (document.body.innerText || '').replace(/\\s+/g, ' ').slice(0, 4000);
      const metrics = [];
      const rules = [
        { label: '积分', re: /(?:当前|我的|总)?积分[：:\\s]*([\\d,]+(?:\\.\\d+)?(?:\\s*[KMBWkmbw万千亿](?![A-Za-z]))?\\+?)/ },
        { label: '烧饼', re: /(?:当前|我的)?烧饼(?:余额)?[：:\\s]*([\\d,]+(?:\\.\\d+)?(?:\\s*[KMBWkmbw万千亿](?![A-Za-z]))?\\+?)/ },
        { label: '活跃度', re: /(?:社区)?活跃(?:度)?[：:\\s]*([A-Za-z0-9.,+%]+)/ }
      ];
      rules.forEach(({ label, re }) => {
        const m = text.match(re);
        if (m && m[1]) {
          metrics.push({ label, value: m[1].replace(/\\s+/g, ''), url: location.href });
        }
      });
      if (metrics.length > 0) {
        console.info('__SHAOBING_ASSETS__:' + JSON.stringify(metrics));
      }
    } catch {}
  })();
`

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
    if (paneMode === 'reader') {
      await el.executeJavaScript(ASSET_SCRAPE_SCRIPT)
    }
  } catch {
    // ignore if webview not ready
  }
}

watch(
  [() => store.effectiveTheme, () => store.skin],
  () => {
    for (const id of themeStaggerTimers) window.clearTimeout(id)
    themeStaggerTimers = []

    const activeKey = store.activeTabKey
    const activeEl = activeKey ? webviewMap.get(activeKey) : null
    if (activeKey && activeEl) {
      void purifyWebview(activeKey, activeEl, true)
    }

    let delay = 80
    for (const [key, el] of webviewMap.entries()) {
      if (key === activeKey) continue
      const timerId = window.setTimeout(() => {
        if (webviewMap.get(key) === el) {
          void purifyWebview(key, el, true)
        }
      }, delay)
      themeStaggerTimers.push(timerId)
      delay += 80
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
    delete failedTabs[key]
    return
  }
  if (webviewMap.get(key) === el) return
  webviewMap.set(key, el)
  maskingTabs[key] = true
  delete failedTabs[key]

  el.addEventListener('will-navigate', () => {
    maskingTabs[key] = true
    delete failedTabs[key]
  })

  el.addEventListener('dom-ready', async () => {
    cssKeyMap.delete(key)
    delete failedTabs[key]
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

  el.addEventListener('did-fail-load', (e: any) => {
    if (!e?.isMainFrame) return
    if (Number(e.errorCode) === -3) return
    maskingTabs[key] = false
    failedTabs[key] = String(e.errorDescription || '网络连接异常，请检查网络或代理设置')
  })

  el.addEventListener('found-in-page', (e: any) => {
    if (key !== store.activeTabKey || !e?.result) return
    findActiveMatch.value = Number(e.result.activeMatchOrdinal || 0)
    findTotalMatches.value = Number(e.result.matches || 0)
  })

  el.addEventListener('console-message', (e: any) => {
    const msg = String(e.message || '')
    if (msg.startsWith('__SHAOBING_ASSETS__:')) {
      try {
        const metrics = JSON.parse(msg.slice('__SHAOBING_ASSETS__:'.length))
        if (Array.isArray(metrics)) {
          store.updateUserAssets(metrics)
        }
      } catch {
        // ignore
      }
    }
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
          store.closeTab(key, true)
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
  if (store.activeTabKey) {
    maskingTabs[store.activeTabKey] = true
    delete failedTabs[store.activeTabKey]
  }
  getActiveWebview()?.reload?.()
}

function handleRetryTab(key: string): void {
  delete failedTabs[key]
  maskingTabs[key] = true
  webviewMap.get(key)?.reload?.()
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
  <section ref="panelRef" class="relative flex h-full min-w-0 flex-1 flex-col bg-lindo-panel">
    <!-- Clean Multi-Tab Bar + Window Controls -->
    <header
      class="drag-region flex h-11 shrink-0 items-center justify-between gap-1.5 border-b border-lindo-border bg-lindo-bg px-2.5"
    >
      <!-- Multi Tabs Area (Dynamic Elastic Tabs + Fixed New Tab & Tab List Controls) -->
      <div class="no-drag flex min-w-0 flex-1 items-center gap-1">
        <div
          ref="tabStripRef"
          class="tab-strip-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
          @wheel="handleTabStripWheel"
          @contextmenu.prevent="openTabContextMenu($event, null)"
        >
          <button
            v-for="tab in store.tabs"
            :key="tab.key"
            :ref="(el) => bindTabBtnRef(tab.key, el)"
            draggable="true"
            class="group relative flex items-center gap-1.5 rounded-lg border py-1 text-xs transition"
            :class="[
              tab.pinned
                ? isNarrowPanel
                  ? 'w-7 shrink-0 justify-center px-0'
                  : 'max-w-[116px] shrink-0 px-2'
                : store.activeTabKey === tab.key
                  ? 'min-w-[96px] max-w-[200px] flex-1 px-2'
                  : 'min-w-[72px] max-w-[200px] flex-1 px-2',
              draggingTabKey === tab.key ? 'opacity-50' : '',
              store.activeTabKey === tab.key
                ? 'border-lindo-border bg-lindo-card font-semibold text-zinc-900 dark:text-zinc-100'
                : tab.sleeping
                  ? 'border-transparent text-zinc-400 opacity-65 hover:bg-lindo-hover hover:opacity-100'
                  : 'border-transparent text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400'
            ]"
            :title="
              tab.pinned
                ? `${tab.title}（已固定 · 拖拽排序 · 右键可取消固定）`
                : tab.sleeping
                  ? `${tab.title}（已自动休眠释放内存 · 点击唤醒，中键关闭）`
                  : `${tab.title}（拖拽排序 · 中键关闭 · 右键可固定或批量关闭）`
            "
            @click="store.activateTab(tab.key)"
            @auxclick.middle.prevent="store.closeTab(tab.key, false)"
            @contextmenu.prevent.stop="openTabContextMenu($event, tab.key)"
            @dragstart="handleTabDragStart(tab.key, $event)"
            @dragover.prevent
            @drop.prevent="handleTabDrop(tab.key)"
            @dragend="handleTabDragEnd"
          >
            <Pin v-if="tab.pinned" class="h-3 w-3 shrink-0 text-lindo-accent" />
            <Moon v-else-if="tab.sleeping" class="h-3 w-3 shrink-0 text-zinc-400" />
            <LogIn v-else-if="tab.isLogin" class="h-3.5 w-3.5 shrink-0 text-lindo-accent" />
            <Sparkles v-else-if="tab.isPromos" class="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <Trophy
              v-else-if="isLeaderboardUrl(tab.url)"
              class="h-3.5 w-3.5 shrink-0 text-amber-500"
            />
            <FileText v-else class="h-3.5 w-3.5 shrink-0 text-lindo-accent" />

            <span
              v-if="!(tab.pinned && isNarrowPanel)"
              class="min-w-0 flex-1 truncate text-left"
            >
              {{ tab.title }}
            </span>

            <span
              v-if="!tab.pinned"
              :class="
                isCompactTabs && store.activeTabKey !== tab.key
                  ? 'pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 rounded bg-lindo-hover/95 p-0.5 text-zinc-400 opacity-0 shadow-sm transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 hover:bg-rose-500/20 hover:text-rose-400'
                  : 'shrink-0 rounded p-0.5 text-zinc-400 opacity-75 transition hover:bg-rose-500/20 hover:text-rose-400 group-hover:opacity-100'
              "
              title="关闭标签"
              @click.stop="store.closeTab(tab.key, true)"
            >
              <X class="h-3 w-3" />
            </span>
          </button>
        </div>

        <!-- Fixed Controls: Always visible regardless of tab scroll -->
        <div class="flex shrink-0 items-center gap-0.5">
          <button
            class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-lindo-hover hover:text-lindo-accent"
            title="新建标签"
            @click="handleOpenNewTab"
          >
            <Plus class="h-3.5 w-3.5" />
          </button>

          <button
            v-if="store.tabs.length > 0"
            ref="tabListBtnRef"
            class="flex h-7 shrink-0 items-center gap-1 rounded-lg border px-1.5 text-[11px] font-medium transition"
            :class="
              tabListMenu.open
                ? 'border-lindo-accent/40 bg-lindo-accentSoft text-lindo-accent'
                : 'border-lindo-border/80 bg-lindo-card/70 text-zinc-500 hover:bg-lindo-hover hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100'
            "
            title="查看全部已打开标签（快速切换或关闭）"
            @click="toggleTabListMenu"
          >
            <List class="h-3 w-3 shrink-0" />
            <span class="font-mono text-[10.5px] leading-none">{{ store.tabs.length }}</span>
            <ChevronDown class="h-3 w-3 shrink-0 opacity-75" />
          </button>
        </div>
      </div>

      <!-- Compact Action Toolbar + Window Controls (auto-collapses secondary actions in narrow split) -->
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
          class="mr-0.5 flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-400 transition hover:bg-emerald-500/25"
          title="有新版本可用"
          @click="store.openSettingsModal('update')"
        >
          <DownloadCloud class="h-3 w-3" />
          <span v-if="!isNarrowPanel">{{
            store.updateState.status === 'downloaded' ? '重启更新' : '新版本'
          }}</span>
        </button>

        <template v-if="!isNarrowPanel">
          <button
            v-if="store.activeTab"
            class="rounded-lg p-1.5 transition hover:bg-lindo-hover"
            :class="
              findOpen ? 'bg-lindo-accentSoft text-lindo-accent' : 'text-zinc-500 dark:text-zinc-400'
            "
            title="页内查找 (Ctrl+F)"
            @click="findOpen ? closeFindBar() : openFindBar()"
          >
            <Search class="h-3.5 w-3.5" />
          </button>

          <button
            v-if="store.activeTab"
            class="rounded-lg p-1.5 text-zinc-500 transition hover:bg-lindo-hover dark:text-zinc-400"
            title="返回上一页"
            @click="handleBack"
          >
            <ArrowLeft class="h-3.5 w-3.5" />
          </button>
        </template>

        <button
          v-if="store.activeTab"
          class="rounded-lg p-1.5 text-zinc-500 transition hover:bg-lindo-hover dark:text-zinc-400"
          title="刷新当前内容"
          @click="handleRefreshActive"
        >
          <RefreshCw class="h-3.5 w-3.5" />
        </button>

        <button
          v-if="isNarrowPanel && store.activeTab"
          ref="moreBtnRef"
          class="rounded-lg p-1.5 transition hover:bg-lindo-hover"
          :class="
            moreMenu.open || findOpen
              ? 'bg-lindo-accentSoft text-lindo-accent'
              : 'text-zinc-500 dark:text-zinc-400'
          "
          title="更多页面操作（查找 / 返回 / 在浏览器打开）"
          @click="toggleMoreMenu"
        >
          <MoreHorizontal class="h-3.5 w-3.5" />
        </button>

        <button
          class="ml-0.5 flex items-center gap-1 rounded-lg border border-lindo-accent/30 bg-lindo-accentSoft py-1 text-[11px] font-medium text-lindo-accent transition hover:opacity-90"
          :class="isNarrowPanel ? 'px-1.5' : 'px-2'"
          :title="
            store.authStatus.loggedIn
              ? `${store.authStatus.username || '个人中心'} · 打开个人中心 (/profile)`
              : '在当前面板内登录账号'
          "
          @click="store.openProfileCenter()"
        >
          <User v-if="store.authStatus.loggedIn" class="h-3 w-3" />
          <LogIn v-else class="h-3 w-3" />
          <span v-if="!isNarrowPanel">{{
            store.authStatus.loggedIn ? store.authStatus.username || '个人中心' : '登录'
          }}</span>
        </button>

        <button
          v-if="!isNarrowPanel && store.activeTab"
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

    <!-- Floating Ctrl+F Find-in-Page Bar -->
    <div
      v-if="findOpen && store.activeTab"
      class="absolute right-4 top-14 z-30 flex items-center gap-1.5 rounded-xl border border-lindo-border bg-lindo-card/95 px-2.5 py-1.5 text-xs text-zinc-900 shadow-2xl shadow-black/30 backdrop-blur-xl dark:text-zinc-100"
    >
      <Search class="h-3.5 w-3.5 shrink-0 text-lindo-accent" />
      <input
        ref="findInputRef"
        v-model="findQuery"
        type="text"
        placeholder="页内查找关键词..."
        class="w-40 bg-transparent text-xs outline-none placeholder:text-zinc-400"
        @keydown="handleFindKeydown"
      />
      <span
        v-if="findQuery.trim()"
        class="min-w-[42px] text-center font-mono text-[11px] text-zinc-400"
      >
        {{ findTotalMatches > 0 ? `${findActiveMatch} / ${findTotalMatches}` : '0 / 0' }}
      </span>
      <div class="h-3.5 w-[1px] bg-lindo-border" />
      <button
        class="rounded-md p-1 text-zinc-400 transition hover:bg-lindo-hover hover:text-zinc-900 dark:hover:text-zinc-100"
        title="上一个匹配 (Shift+Enter)"
        @click="runFind(false, true)"
      >
        <ChevronUp class="h-3.5 w-3.5" />
      </button>
      <button
        class="rounded-md p-1 text-zinc-400 transition hover:bg-lindo-hover hover:text-zinc-900 dark:hover:text-zinc-100"
        title="下一个匹配 (Enter)"
        @click="runFind(true, true)"
      >
        <ChevronDown class="h-3.5 w-3.5" />
      </button>
      <button
        class="rounded-md p-1 text-zinc-400 transition hover:bg-lindo-hover hover:text-zinc-900 dark:hover:text-zinc-100"
        title="关闭查找 (Esc)"
        @click="closeFindBar"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>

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

    <!-- Multi-Tab Purified Live WebViews (unmounts sleeping background tabs to save RAM) -->
    <div v-else class="relative flex-1 overflow-hidden bg-lindo-panel">
      <div
        v-for="tab in store.tabs"
        :key="tab.key"
        v-show="tab.key === store.activeTabKey"
        class="relative h-full w-full"
      >
        <webview
          v-if="!tab.sleeping"
          :ref="(el: unknown) => bindWebviewRef(tab.key, el)"
          :src="tab.url"
          partition="persist:linuxsb"
          class="h-full w-full bg-lindo-panel"
        />
        <div
          v-if="!tab.sleeping && failedTabs[tab.key]"
          class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-lindo-panel px-6 text-center"
        >
          <WifiOff class="h-9 w-9 text-zinc-400" />
          <div class="space-y-1">
            <div class="text-sm font-bold text-zinc-900 dark:text-zinc-100">页面加载失败</div>
            <div class="max-w-sm break-all text-xs text-zinc-400">{{ failedTabs[tab.key] }}</div>
          </div>
          <button
            class="flex items-center gap-1.5 rounded-xl bg-lindo-accent px-4 py-2 text-xs font-bold text-lindo-accentFg transition hover:opacity-90"
            @click="handleRetryTab(tab.key)"
          >
            <RefreshCw class="h-3.5 w-3.5" />
            <span>重新加载</span>
          </button>
        </div>
        <div
          v-if="!tab.sleeping"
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
          class="fixed z-50 w-48 rounded-xl border border-lindo-border bg-lindo-card/95 p-1 text-xs text-zinc-800 shadow-2xl shadow-black/40 backdrop-blur-xl dark:text-zinc-200"
          :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
          @click.stop
        >
          <template v-if="contextTargetTab">
            <button
              v-if="!contextTargetTab.isLogin"
              class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-lindo-hover"
              @click="handleCtxTogglePin"
            >
              <PinOff v-if="contextTargetTab.pinned" class="h-3.5 w-3.5 text-lindo-accent" />
              <Pin v-else class="h-3.5 w-3.5 text-lindo-accent" />
              <span>{{ contextTargetTab.pinned ? '取消固定标签' : '固定该标签（防误关）' }}</span>
            </button>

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
            v-if="store.canReopenClosedTab"
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-lindo-hover"
            @click="handleCtxReopenClosed"
          >
            <RotateCcw class="h-3.5 w-3.5 text-lindo-accent" />
            <span>恢复刚关闭的标签</span>
          </button>

          <button
            v-if="store.tabs.length > 0"
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-rose-500 transition hover:bg-rose-500/15"
            @click="handleCtxCloseAll"
          >
            <Trash2 class="h-3.5 w-3.5" />
            <span>关闭所有非固定标签</span>
          </button>
        </div>
      </div>

      <!-- Fixed Tab List Dropdown Popover -->
      <div
        v-if="tabListMenu.open"
        class="fixed inset-0 z-50"
        @click="tabListMenu.open = false"
        @contextmenu.prevent="tabListMenu.open = false"
      >
        <div
          class="fixed z-50 w-72 overflow-hidden rounded-xl border border-lindo-border bg-lindo-card/95 text-xs text-zinc-800 shadow-2xl shadow-black/40 backdrop-blur-xl dark:text-zinc-200"
          :style="{ left: `${tabListMenu.x}px`, top: `${tabListMenu.y}px` }"
          @click.stop
        >
          <div
            class="flex items-center justify-between border-b border-lindo-border px-3 py-2 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400"
          >
            <span>已打开标签 ({{ store.tabs.length }})</span>
            <button
              v-if="store.canReopenClosedTab"
              class="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-lindo-accent transition hover:bg-lindo-hover"
              title="恢复刚关闭的标签 (Ctrl+Shift+T)"
              @click="
                () => {
                  store.reopenLastClosedTab()
                  tabListMenu.open = false
                }
              "
            >
              <RotateCcw class="h-3 w-3" />
              <span>恢复</span>
            </button>
          </div>

          <div class="max-h-[340px] space-y-0.5 overflow-y-auto p-1">
            <div
              v-for="tab in store.tabs"
              :key="tab.key"
              class="group flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition"
              :class="
                store.activeTabKey === tab.key
                  ? 'bg-lindo-accentSoft font-semibold text-zinc-900 dark:text-zinc-100'
                  : tab.sleeping
                    ? 'text-zinc-400 hover:bg-lindo-hover hover:text-zinc-700 dark:hover:text-zinc-200'
                    : 'text-zinc-700 hover:bg-lindo-hover dark:text-zinc-300'
              "
              :title="tab.title"
              @click="handleTabListSelect(tab.key)"
            >
              <Pin v-if="tab.pinned" class="h-3.5 w-3.5 shrink-0 text-lindo-accent" />
              <span
                v-else-if="store.activeTabKey === tab.key"
                class="h-2 w-2 shrink-0 rounded-full bg-lindo-accent"
              />
              <Moon v-else-if="tab.sleeping" class="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <Sparkles v-else-if="tab.isPromos" class="h-3.5 w-3.5 shrink-0 text-amber-500" />
              <Trophy
                v-else-if="isLeaderboardUrl(tab.url)"
                class="h-3.5 w-3.5 shrink-0 text-amber-500"
              />
              <FileText v-else class="h-3.5 w-3.5 shrink-0 text-zinc-400" />

              <span class="min-w-0 flex-1 truncate">{{ tab.title }}</span>

              <span
                v-if="tab.pinned"
                class="shrink-0 rounded bg-lindo-hover px-1 py-0.5 text-[10px] text-zinc-400"
              >
                固定
              </span>
              <button
                v-else
                class="shrink-0 rounded-md p-1 text-zinc-400 transition hover:bg-rose-500/20 hover:text-rose-400"
                title="关闭该标签"
                @click.stop="handleTabListClose(tab.key)"
              >
                <X class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div
            v-if="hasUnpinnedTabs"
            class="flex items-center justify-between border-t border-lindo-border px-2 py-1.5 text-[11px]"
          >
            <button
              class="rounded-lg px-2 py-1 text-zinc-500 transition dark:text-zinc-400"
              :disabled="!canCloseOthersFromActive"
              :class="
                canCloseOthersFromActive
                  ? 'hover:bg-lindo-hover hover:text-zinc-900 dark:hover:text-zinc-100'
                  : 'cursor-not-allowed opacity-40'
              "
              @click="handleTabListCloseOthers"
            >
              关闭其他
            </button>
            <button
              class="rounded-lg px-2 py-1 text-rose-500 transition hover:bg-rose-500/15"
              @click="handleTabListCloseAll"
            >
              关闭所有非固定
            </button>
          </div>
        </div>
      </div>

      <!-- Narrow Split More Actions Popover -->
      <div
        v-if="moreMenu.open"
        class="fixed inset-0 z-50"
        @click="moreMenu.open = false"
        @contextmenu.prevent="moreMenu.open = false"
      >
        <div
          class="fixed z-50 w-44 rounded-xl border border-lindo-border bg-lindo-card/95 p-1 text-xs text-zinc-800 shadow-2xl shadow-black/40 backdrop-blur-xl dark:text-zinc-200"
          :style="{ left: `${moreMenu.x}px`, top: `${moreMenu.y}px` }"
          @click.stop
        >
          <button
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-lindo-hover"
            :class="findOpen ? 'text-lindo-accent' : ''"
            @click="
              () => {
                moreMenu.open = false
                findOpen ? closeFindBar() : openFindBar()
              }
            "
          >
            <Search class="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            <span>页内查找 (Ctrl+F)</span>
          </button>

          <button
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-lindo-hover"
            @click="
              () => {
                moreMenu.open = false
                handleBack()
              }
            "
          >
            <ArrowLeft class="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            <span>返回上一页</span>
          </button>

          <button
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-lindo-hover"
            @click="
              () => {
                moreMenu.open = false
                handleOpenExternal()
              }
            "
          >
            <ArrowUpRight class="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            <span>在浏览器打开</span>
          </button>
        </div>
      </div>
    </Teleport>
  </section>
</template>
