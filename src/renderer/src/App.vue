<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { useAppStore } from './stores/appStore'
import NavRail from './components/NavRail.vue'
import FeedPanel from './components/FeedPanel.vue'
import ReaderPanel from './components/ReaderPanel.vue'
import MySpacePopover from './components/MySpacePopover.vue'
import HistoryPopover from './components/HistoryPopover.vue'
import DownloadToast from './components/DownloadToast.vue'

const ThemeUpdateModal = defineAsyncComponent(() => import('./components/ThemeUpdateModal.vue'))

const FEED_WIDTH_KEY = 'shaobing:feed_width'
const DEFAULT_FEED_WIDTH = 430
const MIN_FEED_WIDTH = 280
const MAX_FEED_WIDTH = 820
const MIN_READER_WIDTH = 340

function loadSavedFeedWidth(): number {
  try {
    const raw = Number(localStorage.getItem(FEED_WIDTH_KEY))
    if (Number.isFinite(raw) && raw >= MIN_FEED_WIDTH && raw <= MAX_FEED_WIDTH) {
      return Math.round(raw)
    }
  } catch {
    // ignore
  }
  return DEFAULT_FEED_WIDTH
}

const store = useAppStore()
const hasLoadedSettingsModal = ref(false)
const feedWidth = ref(loadSavedFeedWidth())

watch(
  () => store.settingsModalOpen,
  (open) => {
    if (open) hasLoadedSettingsModal.value = true
  }
)
const isResizing = ref(false)
const feedWrapRef = ref<HTMLElement | null>(null)
const splitterRef = ref<HTMLElement | null>(null)

let activePointerId: number | null = null
let startClientX = 0
let startWidth = DEFAULT_FEED_WIDTH
let currentDragWidth = feedWidth.value
let latestClientX = 0
let rafId: number | null = null

const railWidth = computed(() => (store.railCollapsed ? 60 : 156))

function clampWidth(rawWidth: number): number {
  const maxByViewport = Math.max(
    MIN_FEED_WIDTH,
    window.innerWidth - railWidth.value - MIN_READER_WIDTH
  )
  const upper = Math.min(MAX_FEED_WIDTH, maxByViewport)
  return Math.round(Math.min(upper, Math.max(MIN_FEED_WIDTH, rawWidth)))
}

function applyDragFrame(): void {
  rafId = null
  if (!isResizing.value) return
  const next = clampWidth(startWidth + (latestClientX - startClientX))
  if (next === currentDragWidth) return
  currentDragWidth = next
  if (feedWrapRef.value) {
    feedWrapRef.value.style.width = `${next}px`
  }
}

function onSplitterPointerDown(e: PointerEvent): void {
  if (e.button !== 0) return
  e.preventDefault()

  const handle = splitterRef.value
  activePointerId = e.pointerId
  startClientX = e.clientX
  latestClientX = e.clientX
  startWidth = feedWidth.value
  currentDragWidth = feedWidth.value
  isResizing.value = true

  // Lock pointer synchronously on frame 0 so <webview> can never steal events or cause drift
  try {
    handle?.setPointerCapture(e.pointerId)
  } catch {
    // ignore
  }
  document.documentElement.classList.add('is-resizing')
}

function onSplitterPointerMove(e: PointerEvent): void {
  if (!isResizing.value || e.pointerId !== activePointerId) return
  latestClientX = e.clientX
  if (rafId === null) {
    rafId = window.requestAnimationFrame(applyDragFrame)
  }
}

function finishResize(e?: PointerEvent): void {
  if (!isResizing.value) return
  if (e && activePointerId !== null && e.pointerId !== activePointerId) return

  if (rafId !== null) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }

  // Apply final frame accurately
  const finalWidth = clampWidth(startWidth + (latestClientX - startClientX))
  currentDragWidth = finalWidth
  feedWidth.value = finalWidth
  if (feedWrapRef.value) {
    feedWrapRef.value.style.width = `${finalWidth}px`
  }

  const handle = splitterRef.value
  if (activePointerId !== null) {
    try {
      if (handle?.hasPointerCapture(activePointerId)) {
        handle.releasePointerCapture(activePointerId)
      }
    } catch {
      // ignore
    }
  }

  activePointerId = null
  isResizing.value = false
  document.documentElement.classList.remove('is-resizing')

  try {
    localStorage.setItem(FEED_WIDTH_KEY, String(finalWidth))
  } catch {
    // ignore
  }
}

function resetFeedWidth(): void {
  const next = clampWidth(DEFAULT_FEED_WIDTH)
  feedWidth.value = next
  currentDragWidth = next
  if (feedWrapRef.value) {
    feedWrapRef.value.style.width = `${next}px`
  }
  try {
    localStorage.setItem(FEED_WIDTH_KEY, String(next))
  } catch {
    // ignore
  }
}

function handleWindowResize(): void {
  const clamped = clampWidth(feedWidth.value)
  if (clamped !== feedWidth.value) {
    feedWidth.value = clamped
    currentDragWidth = clamped
    if (feedWrapRef.value) {
      feedWrapRef.value.style.width = `${clamped}px`
    }
  }
}

function handleShortcutAction(action: string): void {
  switch (action) {
    case 'find-in-page':
      store.triggerFindInPage()
      break
    case 'focus-search':
      store.focusSearchInput()
      break
    case 'close-tab':
      if (store.activeTabKey) store.closeTab(store.activeTabKey, false)
      break
    case 'reopen-tab':
      store.reopenLastClosedTab()
      break
    case 'toggle-history':
      store.toggleHistoryPopover()
      break
    case 'next-tab':
      store.switchTabByOffset(1)
      break
    case 'prev-tab':
      store.switchTabByOffset(-1)
      break
    default:
      if (action.startsWith('tab-index-')) {
        const idx = Number(action.slice('tab-index-'.length))
        if (Number.isFinite(idx) && idx >= 1 && idx <= 9) {
          store.activateTabByIndex(idx)
        }
      }
      break
  }
}

function handleGlobalKeydown(e: KeyboardEvent): void {
  const mod = e.ctrlKey || e.metaKey
  if (!mod || e.altKey) return

  const key = e.key.toLowerCase()
  if (key === 'k' && !e.shiftKey) {
    e.preventDefault()
    store.focusSearchInput()
  } else if (key === 'f' && !e.shiftKey) {
    e.preventDefault()
    store.triggerFindInPage()
  } else if (key === 'w' && !e.shiftKey) {
    if (store.activeTabKey) {
      e.preventDefault()
      store.closeTab(store.activeTabKey, false)
    }
  } else if (key === 't' && e.shiftKey) {
    e.preventDefault()
    store.reopenLastClosedTab()
  } else if (key === 'h' && !e.shiftKey) {
    e.preventDefault()
    store.toggleHistoryPopover()
  } else if (key === 'tab') {
    e.preventDefault()
    store.switchTabByOffset(e.shiftKey ? -1 : 1)
  } else if (e.key === '=' || e.key === '+') {
    e.preventDefault()
    store.zoomIn()
  } else if (e.key === '-') {
    e.preventDefault()
    store.zoomOut()
  } else if (e.key === '0') {
    e.preventDefault()
    store.resetZoom()
  } else if (!e.shiftKey && /^[1-9]$/.test(e.key)) {
    e.preventDefault()
    store.activateTabByIndex(Number(e.key))
  }
}

function handleGlobalWheel(e: WheelEvent): void {
  if (!e.ctrlKey && !e.metaKey) return
  e.preventDefault()
  if (e.deltaY < 0) {
    store.zoomIn()
  } else if (e.deltaY > 0) {
    store.zoomOut()
  }
}

let offShortcut: (() => void) | null = null

onMounted(() => {
  void store.init()
  window.addEventListener('keydown', handleGlobalKeydown)
  window.addEventListener('wheel', handleGlobalWheel, { passive: false })
  window.addEventListener('resize', handleWindowResize)
  offShortcut = window.shaobing?.onShortcut(handleShortcutAction) || null
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
  window.removeEventListener('wheel', handleGlobalWheel)
  window.removeEventListener('resize', handleWindowResize)
  offShortcut?.()
  finishResize()
})
</script>

<template>
  <main
    class="relative flex h-screen w-screen overflow-hidden bg-lindo-bg text-zinc-900 dark:text-zinc-100"
  >
    <NavRail />

    <div
      ref="feedWrapRef"
      :style="{ width: `${feedWidth}px` }"
      class="h-full shrink-0 will-change-[width]"
    >
      <FeedPanel />
    </div>

    <!-- Real-time Pointer-Captured Split Handle (zero jump, zero drift, continuous resize!) -->
    <div
      ref="splitterRef"
      class="group relative z-30 -mx-1.5 flex h-full w-3 shrink-0 touch-none cursor-col-resize items-center justify-center"
      title="按住左右拖动调节分屏比例（双击恢复默认）"
      @pointerdown="onSplitterPointerDown"
      @pointermove="onSplitterPointerMove"
      @pointerup="finishResize"
      @pointercancel="finishResize"
      @lostpointercapture="finishResize"
      @dblclick="resetFeedWidth"
    >
      <div
        class="h-full w-[2px] transition-colors duration-100"
        :class="
          isResizing
            ? 'bg-lindo-accent shadow-[0_0_8px_var(--shell-accent)]'
            : 'bg-transparent group-hover:bg-lindo-accent/70'
        "
      />
      <div
        class="pointer-events-none absolute h-8 w-1 rounded-full transition-opacity duration-150"
        :class="
          isResizing
            ? 'bg-lindo-accent opacity-100'
            : 'bg-lindo-accent/80 opacity-0 group-hover:opacity-100'
        "
      />
    </div>

    <ReaderPanel />

    <!-- Scheme A Floating My Space Popover -->
    <MySpacePopover />

    <!-- Reading History Floating Popover -->
    <HistoryPopover />

    <!-- Bottom-Right Download Progress & Completion Toasts -->
    <DownloadToast />

    <!-- PureSB Theme Switcher, General Settings, Radar, Boss Key & Auto-Update Modal (lazy-loaded) -->
    <ThemeUpdateModal v-if="hasLoadedSettingsModal || store.settingsModalOpen" />
  </main>
</template>
