<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useAppStore } from './stores/appStore'
import NavRail from './components/NavRail.vue'
import FeedPanel from './components/FeedPanel.vue'
import ReaderPanel from './components/ReaderPanel.vue'
import ThemeUpdateModal from './components/ThemeUpdateModal.vue'
import MySpacePopover from './components/MySpacePopover.vue'

const store = useAppStore()
const feedWidth = ref(430)
const isResizing = ref(false)

function startResize(): void {
  isResizing.value = true
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', stopResize)
}

function onMouseMove(e: MouseEvent): void {
  if (!isResizing.value) return
  const railWidth = store.railCollapsed ? 60 : 156
  const next = Math.min(680, Math.max(300, e.clientX - railWidth))
  feedWidth.value = next
}

function stopResize(): void {
  isResizing.value = false
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', stopResize)
}

onMounted(() => {
  void store.init()
})

onUnmounted(() => {
  stopResize()
})
</script>

<template>
  <main
    class="flex h-screen w-screen overflow-hidden bg-lindo-bg text-zinc-900 dark:text-zinc-100"
  >
    <NavRail />

    <div :style="{ width: `${feedWidth}px` }" class="h-full shrink-0">
      <FeedPanel />
    </div>

    <!-- Draggable Vertical Splitter -->
    <div
      class="h-full w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-lindo-accent/60"
      :class="{ 'bg-lindo-accent': isResizing }"
      title="拖拽调整帖子流宽度"
      @mousedown="startResize"
    />

    <ReaderPanel />

    <!-- Scheme A Floating My Space Popover -->
    <MySpacePopover />

    <!-- PureSB Theme Switcher & Auto-Update Modal -->
    <ThemeUpdateModal />
  </main>
</template>
