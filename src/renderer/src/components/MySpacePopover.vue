<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  Search,
  X,
  FileText,
  MessageSquare,
  Star,
  Bell,
  Mail,
  Paperclip,
  Wallet,
  Coins,
  Receipt,
  UserPlus,
  Pin,
  Megaphone,
  Award,
  Activity,
  Hash,
  SlidersHorizontal,
  PenTool,
  Lock,
  ShieldBan,
  Link2
} from 'lucide-vue-next'
import { useAppStore } from '../stores/appStore'

const store = useAppStore()
const searchQuery = ref('')
const searchInputRef = ref<HTMLInputElement | null>(null)

const iconMap: Record<string, any> = {
  'file-text': FileText,
  'message-square': MessageSquare,
  star: Star,
  bell: Bell,
  mail: Mail,
  paperclip: Paperclip,
  wallet: Wallet,
  coins: Coins,
  receipt: Receipt,
  'user-plus': UserPlus,
  pin: Pin,
  megaphone: Megaphone,
  award: Award,
  activity: Activity,
  hash: Hash,
  sliders: SlidersHorizontal,
  'pen-tool': PenTool,
  lock: Lock,
  'shield-ban': ShieldBan,
  link: Link2
}

const unreadCount = computed(() => store.authStatus.unreadCount || 0)

const quickAssetCards = computed(() => {
  if (store.userAssets.length > 0) {
    return store.userAssets.slice(0, 3)
  }
  const findLink = (kw: string, fallback: string) =>
    store.spaceLinks.find((l) => l.label.includes(kw))?.url || fallback
  const uid = store.authStatus.userId
  return [
    {
      label: '我的积分',
      value: '查看 ↗',
      url: findLink('积分', uid ? `https://linux.sb/user/${uid}?tab=points` : 'https://linux.sb/profile')
    },
    {
      label: '我的烧饼',
      value: '查看 ↗',
      url: findLink('烧饼', 'https://linux.sb/profile')
    },
    {
      label: '社区活跃度',
      value: '查看 ↗',
      url: findLink('活跃', 'https://linux.sb/profile')
    }
  ]
})

const filteredGroups = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return store.groupedSpaceItems
  return store.groupedSpaceItems
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => item.label.toLowerCase().includes(q) || group.title.toLowerCase().includes(q)
      )
    }))
    .filter((group) => group.items.length > 0)
})

const leftOffsetClass = computed(() => (store.railCollapsed ? 'left-[68px]' : 'left-[164px]'))

function getIcon(key: string) {
  return iconMap[key] || Link2
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && store.spacePopoverOpen) {
    store.toggleSpacePopover(false)
  }
}

watch(
  () => store.spacePopoverOpen,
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
      v-if="store.spacePopoverOpen"
      class="fixed inset-0 z-40"
      @click="store.toggleSpacePopover(false)"
    >
      <!-- Floating Frosted-Glass Grouped Popover anchored next to Left Sidebar -->
      <div
        class="fixed bottom-4 z-50 flex max-h-[calc(100vh-32px)] w-[470px] max-w-[calc(100vw-180px)] flex-col overflow-hidden rounded-2xl border border-lindo-border bg-lindo-card/95 text-zinc-900 shadow-2xl shadow-black/40 backdrop-blur-xl transition-all dark:text-zinc-100"
        :class="leftOffsetClass"
        @click.stop
      >
        <!-- Header + Quick Search -->
        <div class="flex items-center justify-between gap-2.5 border-b border-lindo-border px-4 py-3">
          <div class="flex items-center gap-2 shrink-0">
            <span class="text-xs font-bold tracking-wide">我的空间 · 全部功能</span>
            <span
              class="rounded-full bg-lindo-accentSoft px-1.5 py-0.5 text-[10px] font-bold text-lindo-accent"
            >
              {{ store.totalSpaceCount }}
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
              placeholder="快速搜索功能..."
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
            @click="store.toggleSpacePopover(false)"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <!-- Personal Assets / Points Quick Strip -->
        <div
          v-if="store.authStatus.loggedIn"
          class="border-b border-lindo-border bg-lindo-rail/45 px-4 py-2.5"
        >
          <div class="mb-1.5 flex items-center justify-between text-[10.5px] font-semibold text-zinc-400">
            <span>个人资产速览</span>
            <span v-if="store.userAssets.length === 0" class="text-[10px]">点击直达明细</span>
          </div>
          <div class="grid grid-cols-3 gap-2">
            <button
              v-for="asset in quickAssetCards"
              :key="asset.label"
              class="rounded-xl border border-lindo-border bg-lindo-card/85 px-2.5 py-1.5 text-left transition hover:border-lindo-accent/60 hover:bg-lindo-hover"
              @click="asset.url && store.openSpaceItem(asset.label, asset.url)"
            >
              <div class="truncate text-[10px] text-zinc-400">{{ asset.label }}</div>
              <div class="mt-0.5 truncate text-xs font-bold text-lindo-accent">
                {{ asset.value }}
              </div>
            </button>
          </div>
        </div>

        <!-- Grouped 2-Column Items Grid -->
        <div class="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
          <div v-for="group in filteredGroups" :key="group.id">
            <div class="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
              <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: group.dotColor }" />
              <span>{{ group.title }}</span>
            </div>

            <div class="grid grid-cols-2 gap-1.5">
              <button
                v-for="item in group.items"
                :key="item.label"
                class="group flex items-center justify-between gap-2 rounded-xl border border-lindo-border bg-lindo-rail/75 px-3 py-2 text-left text-xs font-medium transition hover:border-lindo-accent/60 hover:bg-lindo-hover hover:text-lindo-accent"
                @click="store.openSpaceItem(item.label, item.url)"
              >
                <span class="flex min-w-0 items-center gap-2">
                  <component
                    :is="getIcon(item.iconKey)"
                    class="h-3.5 w-3.5 shrink-0 text-zinc-400 transition group-hover:text-lindo-accent"
                  />
                  <span class="truncate">{{ item.label }}</span>
                </span>
                <span
                  v-if="item.isNotification && unreadCount > 0"
                  class="shrink-0 rounded-full bg-lindo-accent px-1.5 py-0.5 text-[9px] font-bold leading-none text-lindo-accentFg"
                >
                  {{ unreadCount > 99 ? '99+' : unreadCount }}
                </span>
              </button>
            </div>
          </div>

          <div
            v-if="filteredGroups.length === 0"
            class="py-8 text-center text-xs text-zinc-400"
          >
            未找到匹配「{{ searchQuery }}」的功能项
          </div>
        </div>

        <!-- Subtle Footer -->
        <div
          class="flex items-center justify-between border-t border-lindo-border bg-lindo-rail/50 px-4 py-2 text-[11px] text-zinc-400"
        >
          <span>点击任意项直接在右侧多标签打开</span>
          <button
            v-if="store.authStatus.loggedIn && store.authStatus.profileUrl"
            class="font-medium text-lindo-accent hover:underline"
            @click="store.openSpaceItem(store.authStatus.username ? `${store.authStatus.username} · 主页` : '我的主页', store.authStatus.profileUrl)"
          >
            打开我的公开主页 ↗
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
