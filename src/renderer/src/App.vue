<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useAppStore } from './stores/appStore'
import NavRail from './components/NavRail.vue'
import FeedPanel from './components/FeedPanel.vue'
import ReaderPanel from './components/ReaderPanel.vue'
import ThemeUpdateModal from './components/ThemeUpdateModal.vue'
import MySpacePopover from './components/MySpacePopover.vue'

const FEED_WIDTH_KEY = 'shaobing:feed_width'
const DEFAULT_FEED_WIDTH = 430
const MIN_FEED_WIDTH = 300
const MAX_FEED_WIDTH = 680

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
const feedWidth = ref(loadSavedFeedWidth())
const isResizing = ref(false)
const previewFeedWidth = ref(feedWidth.value)

let rafId: number | null = null
let pendingClientX = 0

const railWidth = computed(() => (store.railCollapsed ? 60 : 156))
const guideOffsetX = computed(() => railWidth.value + previewFeedWidth.value)

function clampFeedWidth(clientX: number): number {
  const maxByViewport = Math.max(MIN_FEED_WIDTH, window.innerWidth - railWidth.value - 360)
  const upper = Math.min(MAX_FEED_WIDTH, maxByViewport)
  return Math.round(Math.min(upper, Math.max(MIN_FEED_WIDTH, clientX - railWidth.value)))
}

function startResize(e: MouseEvent): void {
  e.preventDefault()
  isResizing.value = true
  previewFeedWidth.value = feedWidth.value
  pendingClientX = e.clientX
  window.addEventListener('mousemove', onMouseMove, { passive: true })
  window.addEventListener('mouseup', stopResize)
  window.addEventListener('blur', stopResize)
}

function onMouseMove(e: MouseEvent): void {
  if (!isResizing.value) return
  pendingClientX = e.clientX
  if (rafId !== null) return
  rafId = window.requestAnimationFrame(() => {
    rafId = null
    previewFeedWidth.value = clampFeedWidth(pendingClientX)
  })
}

function stopResize(): void {
  if (!isResizing.value) return
  isResizing.value = false
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', stopResize)
  window.removeEventListener('blur', stopResize)

  feedWidth.value = previewFeedWidth.value
  try {
    localStorage.setItem(FEED_WIDTH_KEY, String(feedWidth.value))
  } catch {
    // ignore
  }
}

function resetFeedWidth(): void {
  feedWidth.value = DEFAULT_FEED_WIDTH
  previewFeedWidth.value = DEFAULT_FEED_WIDTH
  try {
    localStorage.setItem(FEED_WIDTH_KEY, String(DEFAULT_FEED_WIDTH))
  } catch {
    // ignore
  }
}

function handleGlobalKeydown(e: KeyboardEvent): void {
  const mod = e.ctrlKey || e.metaKey
  if (!mod) return

  const key = e.key.toLowerCase()
  if (key === 'k') {
    e.preventDefault()
    store.focusSearchInput()
  } else if (e.key === '=' || e.key === '+') {
    e.preventDefault()
    store.zoomIn()
  } else if (e.key === '-') {
    e.preventDefault()
    store.zoomOut()
  } else if (e.key === '0') {
    e.preventDefault()
    store.resetZoom()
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

onMounted(() => {
  void store.init()
  window.addEventListener('keydown', handleGlobalKeydown)
  window.addEventListener('wheel', handleGlobalWheel, { passive: false })
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
  window.removeEventListener('wheel', handleGlobalWheel)
  stopResize()
})
</script>

<template>
  <main
    class="relative flex h-screen w-screen overflow-hidden bg-lindo-bg text-zinc-900 dark:text-zinc-100"
  >
    <NavRail />

    <div :style="{ width: `${feedWidth}px` }" class="h-full shrink-0">
      <FeedPanel />
    </div>

    <!-- Wide invisible grab handle + crisp center bar; double-click to reset -->
    <div
      class="group relative z-20 -mx-1 flex h-full w-2 shrink-0 cursor-col-resize items-center justify-center"
      title="拖拽调整帖子流宽度（双击恢复默认宽度）"
      @mousedown="startResize"
      @dblclick="resetFeedWidth"
    >
      <div
        class="h-full w-[2px] transition-colors"
        :class="isResizing ? 'bg-lindo-accent' : 'bg-transparent group-hover:bg-lindo-accent/70'"
      />
    </div>

    <ReaderPanel />

    <!-- Full-screen drag shield + 120fps GPU ghost guide line (prevents webview stealing mouse events & eliminates resize lag!) -->
    <div
      v-if="isResizing"
      class="fixed inset-0 z-50 cursor-col-resize select-none"
      @mouseup="stopResize"
    >
      <div
        class="pointer-events-none fixed bottom-0 left-0 top-0 w-[2px] bg-lindo-accent shadow-[0_0_12px_var(--shell-accent)] will-change-transform"
        :style="{ transform: `translate3d(${guideOffsetX}px, 0, 0)` }"
      >
        <span
          class="absolute left-2 top-1/2 -translate-y-1/2 rounded-md border border-lindo-border bg-lindo-card px-2 py-0.5 font-mono text-[11px] font-bold text-lindo-accent shadow-lg"
        >
          {{ previewFeedWidth }}px
        </span>
      </div>
    </div>

    <!-- Scheme A Floating My Space Popover -->
    <MySpacePopover />

    <!-- PureSB Theme Switcher, Boss Key & Auto-Update Modal -->
    <ThemeUpdateModal />
  </main>
</template>
