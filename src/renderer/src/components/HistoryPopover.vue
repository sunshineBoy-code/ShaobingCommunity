<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { Clock, Search, X, Trash2, FileText } from 'lucide-vue-next'
import { useAppStore } from '../stores/appStore'

const store = useAppStore()
const searchQuery = ref('')
const searchInputRef = ref<HTMLInputElement | null>(null)

const leftOffsetClass = computed(() => (store.railCollapsed ? 'left-[68px]' : 'left-[164px]'))

const filteredHistory = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return store.readingHistory
  return store.readingHistory.filter(
    (item) => item.title.toLowerCase().includes(q) || item.url.toLowerCase().includes(q)
  )
})

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 60) return '刚刚'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`
  const days = Math.floor(diffSec / 86400)
  if (days < 7) return `${days} 天前`
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function openHistoryItem(title: string, url: string): void {
  store.toggleHistoryPopover(false)
  store.openUrlInReader(title, url)
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && store.historyPopoverOpen) {
    store.toggleHistoryPopover(false)
  }
}

watch(
  () => store.historyPopoverOpen,
  (open) => {
    if (open) {
      searchQuery.value = ''
      void nextTick(() => {
        searchInputRef.value?.focus()
      })
    }
  }
)

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="store.historyPopoverOpen"
      class="fixed inset-0 z-40"
      @click="store.toggleHistoryPopover(false)"
    >
      <div
        class="fixed bottom-4 z-50 flex max-h-[calc(100vh-32px)] w-[430px] max-w-[calc(100vw-180px)] flex-col overflow-hidden rounded-2xl border border-lindo-border bg-lindo-card/95 text-zinc-900 shadow-2xl shadow-black/40 backdrop-blur-xl transition-all dark:text-zinc-100"
        :class="leftOffsetClass"
        @click.stop
      >
        <!-- Header -->
        <div class="flex items-center justify-between gap-2.5 border-b border-lindo-border px-4 py-3">
          <div class="flex shrink-0 items-center gap-1.5">
            <Clock class="h-3.5 w-3.5 text-lindo-accent" />
            <span class="text-xs font-bold tracking-wide">阅读历史</span>
            <span
              class="rounded-full bg-lindo-accentSoft px-1.5 py-0.5 text-[10px] font-bold text-lindo-accent"
            >
              {{ store.readingHistory.length }}
            </span>
          </div>

          <div
            class="flex flex-1 items-center gap-1.5 rounded-lg border border-lindo-border bg-lindo-bg px-2.5 py-1"
          >
            <Search class="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            <input
              ref="searchInputRef"
              v-model="searchQuery"
              type="text"
              placeholder="搜索历史标题..."
              class="w-full bg-transparent text-xs text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
            />
            <button
              v-if="searchQuery"
              class="text-zinc-400 hover:text-zinc-200"
              @click="searchQuery = ''"
            >
              <X class="h-3 w-3" />
            </button>
          </div>

          <button
            class="rounded-lg p-1 text-zinc-400 transition hover:bg-lindo-hover hover:text-zinc-900 dark:hover:text-zinc-100"
            title="关闭 (Esc)"
            @click="store.toggleHistoryPopover(false)"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <!-- History List -->
        <div class="flex-1 space-y-1 overflow-y-auto px-3 py-2.5">
          <div
            v-for="item in filteredHistory"
            :key="item.url"
            class="group flex items-center justify-between gap-2 rounded-xl border border-transparent px-2.5 py-2 transition hover:border-lindo-border hover:bg-lindo-hover"
          >
            <button
              class="flex min-w-0 flex-1 items-center gap-2 text-left"
              @click="openHistoryItem(item.title, item.url)"
            >
              <FileText class="h-3.5 w-3.5 shrink-0 text-zinc-400 group-hover:text-lindo-accent" />
              <div class="min-w-0 flex-1">
                <div
                  class="truncate text-xs font-medium text-zinc-800 group-hover:text-lindo-accent dark:text-zinc-200"
                >
                  {{ item.title }}
                </div>
                <div class="mt-0.5 text-[10px] text-zinc-400">
                  {{ formatRelativeTime(item.visitedAt) }}
                </div>
              </div>
            </button>
            <button
              class="shrink-0 rounded-lg p-1 text-zinc-400 opacity-0 transition hover:bg-rose-500/15 hover:text-rose-400 group-hover:opacity-100"
              title="删除该条记录"
              @click="store.removeHistoryItem(item.url)"
            >
              <X class="h-3 w-3" />
            </button>
          </div>

          <div
            v-if="filteredHistory.length === 0"
            class="py-10 text-center text-xs text-zinc-400"
          >
            {{
              store.readingHistory.length === 0
                ? '还没有浏览记录，点击帖子后会自动记录在这里'
                : `未找到包含「${searchQuery}」的历史记录`
            }}
          </div>
        </div>

        <!-- Footer -->
        <div
          class="flex items-center justify-between border-t border-lindo-border bg-lindo-rail/50 px-4 py-2 text-[11px] text-zinc-400"
        >
          <span>最多本地保留最近 100 条（Ctrl+H 快捷打开）</span>
          <button
            v-if="store.readingHistory.length > 0"
            class="flex items-center gap-1 font-medium text-rose-400 transition hover:underline"
            @click="store.clearHistory()"
          >
            <Trash2 class="h-3 w-3" />
            <span>清空历史</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
