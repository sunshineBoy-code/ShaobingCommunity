<script setup lang="ts">
import { computed } from 'vue'
import {
  LayoutGrid,
  MessageCircleWarning,
  Code2,
  FolderGit2,
  Gift,
  HelpCircle,
  Brain,
  Megaphone,
  Scale,
  BellRing,
  Waves,
  Bell,
  Mail,
  Star,
  Sparkles,
  Trophy,
  Clock,
  Radar,
  ChevronRight,
  Grid2x2,
  PenSquare,
  Pin,
  Sun,
  Moon,
  Palette,
  Keyboard,
  DownloadCloud,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-vue-next'
import { useAppStore } from '../stores/appStore'
import { FORUM_BOARDS } from '../data/mockData'
import logoPng from '../assets/logo.png'

const store = useAppStore()
const isCompact = computed(() => store.railCollapsed)
const unreadCount = computed(() => store.authStatus.unreadCount || 0)

const boardIconMap: Record<string, any> = {
  all: LayoutGrid,
  '1': MessageCircleWarning,
  '4': Code2,
  '3': FolderGit2,
  '2': Gift,
  '5': HelpCircle,
  '7': Brain,
  '8': Megaphone,
  '6': Scale,
  '9': BellRing,
  '10': Waves
}

function getBoardIcon(id: string) {
  return boardIconMap[id] || LayoutGrid
}
</script>

<template>
  <aside
    class="flex h-full shrink-0 flex-col border-r border-lindo-border bg-lindo-rail text-zinc-800 transition-[width] duration-150 dark:text-zinc-200"
    :class="isCompact ? 'w-[60px]' : 'w-[156px]'"
  >
    <!-- Top User Avatar (logged in) or PureSB Logo (logged out) -->
    <div
      class="drag-region flex h-11 shrink-0 items-center justify-between border-b border-lindo-border px-2.5"
    >
      <button
        class="no-drag flex min-w-0 items-center gap-2 rounded-lg py-0.5 text-left transition hover:opacity-90"
        :class="isCompact ? 'mx-auto justify-center' : 'flex-1'"
        :title="
          store.authStatus.loggedIn
            ? `${store.authStatus.username || '已登录'}（点击打开个人中心）`
            : '烧饼社区（点击登录）'
        "
        @click="store.openProfileCenter()"
      >
        <div
          class="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg shadow-sm"
          :class="
            store.authStatus.loggedIn && store.authStatus.avatar
              ? 'ring-2 ring-lindo-accent/50'
              : ''
          "
        >
          <img
            v-if="store.authStatus.loggedIn && store.authStatus.avatar"
            :src="store.authStatus.avatar"
            :alt="store.authStatus.username || '用户头像'"
            class="h-full w-full object-cover"
          />
          <img v-else :src="logoPng" alt="烧饼社区" class="h-full w-full object-cover" />
          <span
            v-if="store.authStatus.loggedIn"
            class="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-400 ring-1 ring-lindo-rail"
          />
        </div>

        <div v-if="!isCompact" class="min-w-0 flex-1">
          <div class="truncate text-xs font-bold leading-tight text-zinc-900 dark:text-zinc-100">
            {{ store.authStatus.loggedIn ? store.authStatus.username || '烧饼佬友' : '烧饼社区' }}
          </div>
          <div class="truncate text-[10px] leading-tight text-zinc-400">
            {{ store.authStatus.loggedIn ? '个人中心' : '点击登录' }}
          </div>
        </div>
      </button>
    </div>

    <!-- Prominent Create Post Button -->
    <div class="px-2 pb-1.5 pt-2.5">
      <button
        class="flex w-full items-center justify-center gap-1.5 rounded-xl bg-lindo-accent py-2 text-xs font-bold text-lindo-accentFg shadow-sm transition hover:opacity-90"
        :class="isCompact ? 'px-0' : 'px-3'"
        title="发布新帖"
        @click="store.openNewTopicInline()"
      >
        <PenSquare class="h-3.5 w-3.5 shrink-0" />
        <span v-if="!isCompact">发布新帖</span>
      </button>
    </div>

    <!-- Scrollable Boards & Personal Space -->
    <div class="flex-1 overflow-y-auto px-2 py-1.5">
      <div
        v-if="!isCompact"
        class="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400"
      >
        社区板块
      </div>

      <nav class="space-y-0.5">
        <button
          v-for="board in FORUM_BOARDS"
          :key="board.id"
          class="group relative flex w-full items-center rounded-lg py-1.5 text-xs font-medium transition-colors"
          :class="[
            isCompact ? 'justify-center px-0' : 'gap-2 px-2.5',
            store.activeSection === 'board' && store.activeBoardId === board.id
              ? 'bg-lindo-accentSoft font-semibold text-lindo-accent'
              : 'text-zinc-600 hover:bg-lindo-hover hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
          ]"
          :title="board.name"
          @click="store.selectBoard(board.id)"
        >
          <span
            v-if="store.activeSection === 'board' && store.activeBoardId === board.id"
            class="absolute bottom-1.5 left-0 top-1.5 w-[3px] rounded-r-full bg-lindo-accent"
          />
          <component :is="getBoardIcon(board.id)" class="h-3.5 w-3.5 shrink-0" />
          <span v-if="!isCompact" class="truncate">{{ board.name }}</span>
        </button>
      </nav>

      <div class="my-2.5 h-[1px] bg-lindo-border" />

      <div
        v-if="!isCompact"
        class="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400"
      >
        我的空间
      </div>

      <div class="space-y-0.5">
        <button
          class="relative flex w-full items-center rounded-lg py-1.5 text-xs font-medium transition-colors"
          :class="[
            isCompact ? 'justify-center px-0' : 'justify-between px-2.5',
            store.activeSection === 'notifications'
              ? 'bg-lindo-accentSoft font-semibold text-lindo-accent'
              : 'text-zinc-600 hover:bg-lindo-hover dark:text-zinc-400 dark:hover:text-zinc-100'
          ]"
          title="我的通知"
          @click="store.openNotificationsInline()"
        >
          <span class="flex items-center gap-2">
            <Bell class="h-3.5 w-3.5 shrink-0" />
            <span v-if="!isCompact">我的通知</span>
          </span>
          <span
            v-if="unreadCount > 0"
            class="rounded-full bg-lindo-accent px-1.5 py-0.5 text-[9px] font-bold leading-none text-lindo-accentFg"
            :class="isCompact ? 'absolute right-1 top-0.5' : ''"
          >
            {{ unreadCount > 99 ? '99+' : unreadCount }}
          </span>
        </button>

        <button
          class="flex w-full items-center rounded-lg py-1.5 text-xs font-medium transition-colors"
          :class="[
            isCompact ? 'justify-center px-0' : 'gap-2 px-2.5',
            store.activeSection === 'messages'
              ? 'bg-lindo-accentSoft font-semibold text-lindo-accent'
              : 'text-zinc-600 hover:bg-lindo-hover dark:text-zinc-400 dark:hover:text-zinc-100'
          ]"
          title="我的私信"
          @click="store.openDirectMessagesInline()"
        >
          <Mail class="h-3.5 w-3.5 shrink-0" />
          <span v-if="!isCompact">我的私信</span>
        </button>

        <button
          class="flex w-full items-center rounded-lg py-1.5 text-xs font-medium transition-colors"
          :class="[
            isCompact ? 'justify-center px-0' : 'gap-2 px-2.5',
            store.activeSection === 'favorites'
              ? 'bg-lindo-accentSoft font-semibold text-lindo-accent'
              : 'text-zinc-600 hover:bg-lindo-hover dark:text-zinc-400 dark:hover:text-zinc-100'
          ]"
          title="我的收藏"
          @click="store.openFavoritesInline()"
        >
          <Star class="h-3.5 w-3.5 shrink-0" />
          <span v-if="!isCompact">我的收藏</span>
        </button>

        <button
          class="flex w-full items-center rounded-lg py-1.5 text-xs font-medium transition-colors"
          :class="[
            isCompact ? 'justify-center px-0' : 'gap-2 px-2.5',
            store.activeSection === 'promos'
              ? 'bg-lindo-accentSoft font-semibold text-lindo-accent'
              : 'text-zinc-600 hover:bg-lindo-hover dark:text-zinc-400 dark:hover:text-zinc-100'
          ]"
          title="社区推广位（点击/隐藏广告领积分）"
          @click="store.openPromotionsInline()"
        >
          <Sparkles class="h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span v-if="!isCompact">推广领积分</span>
        </button>

        <button
          class="flex w-full items-center rounded-lg py-1.5 text-xs font-medium transition-colors"
          :class="[
            isCompact ? 'justify-center px-0' : 'gap-2 px-2.5',
            store.activeSection === 'leaderboard'
              ? 'bg-lindo-accentSoft font-semibold text-lindo-accent'
              : 'text-zinc-600 hover:bg-lindo-hover dark:text-zinc-400 dark:hover:text-zinc-100'
          ]"
          title="用户榜单（富豪 / 评论 / 发帖 / 签到 / 打赏 / 粉丝 / 活跃）"
          @click="store.openLeaderboardInline()"
        >
          <Trophy class="h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span v-if="!isCompact">用户榜单</span>
        </button>

        <button
          class="relative flex w-full items-center rounded-lg py-1.5 text-xs font-medium transition-colors"
          :class="[
            isCompact ? 'justify-center px-0' : 'justify-between px-2.5',
            store.historyPopoverOpen
              ? 'bg-lindo-accentSoft font-semibold text-lindo-accent'
              : 'text-zinc-600 hover:bg-lindo-hover dark:text-zinc-400 dark:hover:text-zinc-100'
          ]"
          title="阅读历史（Ctrl+H）"
          @click="store.toggleHistoryPopover()"
        >
          <span class="flex items-center gap-2">
            <Clock class="h-3.5 w-3.5 shrink-0" />
            <span v-if="!isCompact">阅读历史</span>
          </span>
          <span
            v-if="!isCompact && store.readingHistory.length > 0"
            class="rounded-full bg-zinc-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-zinc-400"
          >
            {{ store.readingHistory.length }}
          </span>
        </button>

        <!-- Scheme A Trigger: Floating Grouped Popover for All 19 Space Features -->
        <button
          class="mt-1 flex w-full items-center rounded-xl border py-1.5 text-xs font-semibold transition-colors"
          :class="[
            isCompact ? 'justify-center px-0' : 'justify-between px-2.5',
            store.spacePopoverOpen
              ? 'border-lindo-accent bg-lindo-accentSoft text-lindo-accent'
              : 'border-lindo-border bg-lindo-card/70 text-zinc-700 hover:border-lindo-accent/50 hover:text-lindo-accent dark:text-zinc-200'
          ]"
          title="展开我的空间全部功能（19项）"
          @click="store.toggleSpacePopover()"
        >
          <span class="flex items-center gap-2">
            <Grid2x2 class="h-3.5 w-3.5 shrink-0 text-lindo-accent" />
            <span v-if="!isCompact">全部空间 ({{ store.totalSpaceCount }})</span>
          </span>
          <ChevronRight
            v-if="!isCompact"
            class="h-3.5 w-3.5 shrink-0 transition-transform"
            :class="{ 'rotate-180': store.spacePopoverOpen }"
          />
        </button>
      </div>
    </div>

    <!-- Bottom Controls: PureSB Themes / Auto-Update / Collapse / Pin / Dark-Light -->
    <div class="space-y-1.5 border-t border-lindo-border p-2">
      <!-- PureSB Theme Switcher Shortcut -->
      <button
        class="flex w-full items-center rounded-lg py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-lindo-hover hover:text-lindo-accent dark:text-zinc-300"
        :class="isCompact ? 'justify-center px-0' : 'justify-between px-2'"
        title="切换 PureSB 主题皮肤（含原生主题）"
        @click="store.openSettingsModal('theme')"
      >
        <span class="flex items-center gap-2">
          <Palette class="h-3.5 w-3.5 shrink-0 text-lindo-accent" />
          <span v-if="!isCompact" class="truncate">{{ store.currentSkinDef.name }}</span>
        </span>
        <span
          v-if="!isCompact"
          class="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15"
          :style="{ background: store.currentSkinDef.swatch }"
        />
      </button>

      <!-- Utility Icons Row -->
      <div
        class="flex items-center"
        :class="isCompact ? 'flex-col gap-1' : 'justify-between gap-0.5'"
      >
        <button
          class="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-lindo-hover dark:text-zinc-400 dark:hover:text-zinc-100"
          :title="isCompact ? '展开左侧菜单' : '折叠为极简图标栏'"
          @click="store.toggleRailCollapsed()"
        >
          <PanelLeftOpen v-if="isCompact" class="h-3.5 w-3.5" />
          <PanelLeftClose v-else class="h-3.5 w-3.5" />
        </button>

        <button
          class="relative flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-lindo-hover hover:text-lindo-accent dark:text-zinc-400"
          :title="
            store.radarConfig.enabled
              ? `新帖雷达监控中 (${store.radarConfig.keywords.length} 个词)`
              : '关键词新帖雷达 · 点击配置'
          "
          @click="store.openSettingsModal('radar')"
        >
          <Radar
            class="h-3.5 w-3.5"
            :class="{ 'text-emerald-400': store.radarConfig.enabled }"
          />
          <span
            v-if="store.radarConfig.enabled"
            class="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-400"
          />
        </button>

        <button
          class="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-lindo-hover hover:text-lindo-accent dark:text-zinc-400"
          :title="
            store.bossKey.enabled
              ? `老板键 (${store.bossKey.accelerator}) · 摸鱼伪装设置`
              : '老板键与摸鱼伪装 · 点击设置'
          "
          @click="store.openSettingsModal('bosskey')"
        >
          <Keyboard class="h-3.5 w-3.5" :class="{ 'text-lindo-accent': store.bossKey.enabled }" />
        </button>

        <button
          class="relative flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-lindo-hover hover:text-lindo-accent dark:text-zinc-400"
          :title="store.hasUpdateReady ? '发现新版本，点击更新' : '检查更新'"
          @click="store.openSettingsModal('update')"
        >
          <DownloadCloud class="h-3.5 w-3.5" :class="{ 'text-emerald-400': store.hasUpdateReady }" />
          <span
            v-if="store.hasUpdateReady"
            class="absolute right-1 top-1 h-2 w-2 rounded-full bg-emerald-400"
          />
        </button>

        <button
          class="flex h-7 w-7 items-center justify-center rounded-lg transition"
          :class="
            store.alwaysOnTop
              ? 'bg-lindo-accentSoft text-lindo-accent'
              : 'text-zinc-500 hover:bg-lindo-hover dark:text-zinc-400 dark:hover:text-zinc-100'
          "
          title="窗口置顶"
          @click="store.toggleAlwaysOnTop()"
        >
          <Pin class="h-3.5 w-3.5" />
        </button>

        <button
          class="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-lindo-hover dark:text-zinc-400 dark:hover:text-zinc-100"
          title="切换深色 / 浅色模式"
          @click="store.toggleTheme()"
        >
          <Sun v-if="store.effectiveTheme === 'dark'" class="h-3.5 w-3.5" />
          <Moon v-else class="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  </aside>
</template>
