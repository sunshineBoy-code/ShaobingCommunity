<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RefreshCw, ArrowLeft, SlidersHorizontal, Link2, Search, X, WifiOff } from 'lucide-vue-next'
import { useAppStore, LINUXSB_HOME } from '../stores/appStore'
import { FEED_SORT_TABS } from '../data/mockData'
import { buildPurifyCss, buildPurifyScript } from '../utils/sitePurifier'

const store = useAppStore()
const feedWebviewRef = ref<any>(null)
const searchInputRef = ref<HTMLInputElement | null>(null)
const searchText = ref('')
const searchHint = ref('')
const isLoading = ref(true)
const isMaskVisible = ref(true)
const loadError = ref('')
const currentFeedUrl = ref(LINUXSB_HOME)
let insertedCssKey = ''
let maskFallbackTimer: number | null = null

function showMask(): void {
  isMaskVisible.value = true
  if (maskFallbackTimer !== null) window.clearTimeout(maskFallbackTimer)
  maskFallbackTimer = window.setTimeout(() => {
    isMaskVisible.value = false
  }, 3500)
}

function hideMaskSoon(): void {
  if (maskFallbackTimer !== null) {
    window.clearTimeout(maskFallbackTimer)
    maskFallbackTimer = null
  }
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      isMaskVisible.value = false
    })
  })
}

function buildFeedRuntimeScript(lockRight: boolean): string {
  return `
    (function() {
      window.__SHAOBING_LOCK_RIGHT__ = ${lockRight ? 'true' : 'false'};

      try {
        const card = document.querySelector('aside.sidebar .user-card');
        if (card) {
          const img = card.querySelector('.user-avatar-big img.avatar-img');
          const nameLink = card.querySelector('a.user-name');
          const notifyLink = card.querySelector('.user-links a[href*="tab=notifications"]');
          const avatar = img ? (img.currentSrc || img.src || '') : '';
          const username = nameLink ? (nameLink.textContent || '').trim() : '';
          const profileUrl = nameLink && nameLink.href ? nameLink.href : '';
          const notificationsUrl = notifyLink && notifyLink.href ? notifyLink.href : '';
          if (avatar || username || profileUrl) {
            console.info('__SHAOBING_USER__:' + JSON.stringify({
              avatar,
              username,
              profileUrl,
              notificationsUrl
            }));
          }

          // Dynamically extract all personal-space links from .user-card .user-links (all 19+ items)
          const linkEls = card.querySelectorAll('.user-links a[href]');
          const spaceLinks = [];
          const seen = new Set();
          linkEls.forEach((a) => {
            const href = a.href || '';
            if (!href) return;
            // Clone and remove badge spans so label stays clean (e.g. "我的通知" instead of "我的通知 3")
            const clone = a.cloneNode(true);
            clone.querySelectorAll('.badge, .count, .unread, span[class*="badge"], span[class*="count"]').forEach((b) => b.remove());
            const label = (clone.textContent || '').replace(/\\s+/g, ' ').replace(/\\s*\\d+\\+?$/, '').trim();
            if (!label || seen.has(label)) return;
            seen.add(label);
            spaceLinks.push({ label, url: href });
          });
          if (spaceLinks.length > 0) {
            console.info('__SHAOBING_SPACE_LINKS__:' + JSON.stringify(spaceLinks));
          }

          // Extract personal asset metrics (points / shaobing / activity / topics / replies) if visible on card
          const cardText = (card.innerText || card.textContent || '').replace(/\\s+/g, ' ').trim();
          const metrics = [];
          const patterns = [
            { label: '积分', re: /(?:我的)?积分[：:\\s]*([\\d,]+(?:\\.\\d+)?(?:\\s*[KMBWkmbw万千亿](?![A-Za-z]))?\\+?)/ },
            { label: '烧饼', re: /(?:我的)?烧饼[：:\\s]*([\\d,]+(?:\\.\\d+)?(?:\\s*[KMBWkmbw万千亿](?![A-Za-z]))?\\+?)/ },
            { label: '活跃度', re: /(?:社区)?活跃(?:度)?[：:\\s]*([A-Za-z0-9.,+%]+)/ },
            { label: '等级', re: /(Lv\\.?\\s*\\d+|等级[：:\\s]*\\d+)/i },
            { label: '主题', re: /主题[：:\\s]*([\\d,]+(?:\\.\\d+)?(?:\\s*[KMBWkmbw万千亿](?![A-Za-z]))?\\+?)/ },
            { label: '回帖', re: /回帖[：:\\s]*([\\d,]+(?:\\.\\d+)?(?:\\s*[KMBWkmbw万千亿](?![A-Za-z]))?\\+?)/ }
          ];
          patterns.forEach(({ label, re }) => {
            const m = cardText.match(re);
            if (m && m[1]) {
              const link = spaceLinks.find((l) => l.label.includes(label));
              metrics.push({ label, value: m[1].replace(/\\s+/g, '').replace(/^等级[：:\\s]*/, 'Lv.'), url: link ? link.url : '' });
            }
          });
          if (metrics.length > 0) {
            console.info('__SHAOBING_ASSETS__:' + JSON.stringify(metrics));
          }
        }
      } catch {}

      if (window.__SHAOBING_HOOKED__) return;
      window.__SHAOBING_HOOKED__ = true;

      function shouldOpenInRight(href) {
        if (!href) return null;
        try {
          const u = new URL(href, location.href);
          if (u.origin !== 'https://linux.sb') return null;
          const p = u.pathname;
          if (/^\\/(login|signin|register|signup)/i.test(p)) {
            return { type: 'login', url: u.href };
          }
          if (!window.__SHAOBING_LOCK_RIGHT__) return null;
          if (/^\\/(topic|user|direct_messages|topic_edit|profile|leaderboard)\\b/i.test(p)) {
            return { type: 'open', url: u.href };
          }
          return null;
        } catch {
          return null;
        }
      }

      document.addEventListener('click', function(e) {
        const target = e.target;
        if (!target || !target.closest) return;
        const anchor = target.closest('a[href]');
        if (!anchor) return;
        const result = shouldOpenInRight(anchor.getAttribute('href'));
        if (!result) return;
        e.preventDefault();
        e.stopPropagation();
        const title = (anchor.textContent || '').trim().slice(0, 60) || '烧饼社区';
        if (result.type === 'login') {
          console.info('__SHAOBING_LOGIN__:' + JSON.stringify({ title: '登录 · 烧饼社区', url: result.url }));
        } else {
          console.info('__SHAOBING_OPEN__:' + JSON.stringify({ title, url: result.url }));
        }
      }, true);
    })();
  `
}

async function applyPurifyAndHooks(replaceOldCss = false): Promise<void> {
  const wv = feedWebviewRef.value
  if (!wv) return
  try {
    if (replaceOldCss && insertedCssKey) {
      await wv.removeInsertedCSS?.(insertedCssKey)
      insertedCssKey = ''
    }
    insertedCssKey = await wv.insertCSS(buildPurifyCss('feed', store.effectiveTheme, store.skin))
    await wv.executeJavaScript(buildPurifyScript('feed', store.effectiveTheme, store.skin))
    await wv.executeJavaScript(buildFeedRuntimeScript(store.lockFeedToRight))
  } catch {
    // Ignore if webview is not yet ready
  }
}

function handleConsoleMessage(e: any): void {
  const msg = String(e.message || '')
  if (msg.startsWith('__SHAOBING_OPEN__:')) {
    try {
      const data = JSON.parse(msg.slice('__SHAOBING_OPEN__:'.length))
      if (data?.url) {
        store.openUrlInReader(data.title || '烧饼社区', data.url)
      }
    } catch {
      // ignore
    }
  } else if (msg.startsWith('__SHAOBING_LOGIN__:')) {
    try {
      const data = JSON.parse(msg.slice('__SHAOBING_LOGIN__:'.length))
      store.openUrlInReader(
        data?.title || '登录 · 烧饼社区',
        data?.url || 'https://linux.sb/login',
        true
      )
    } catch {
      store.openLoginInline()
    }
  } else if (msg.startsWith('__SHAOBING_USER__:')) {
    try {
      const data = JSON.parse(msg.slice('__SHAOBING_USER__:'.length))
      store.updateUserProfile(data)
    } catch {
      // ignore
    }
  } else if (msg.startsWith('__SHAOBING_SPACE_LINKS__:')) {
    try {
      const links = JSON.parse(msg.slice('__SHAOBING_SPACE_LINKS__:'.length))
      store.updateSpaceLinks(links)
    } catch {
      // ignore
    }
  } else if (msg.startsWith('__SHAOBING_ASSETS__:')) {
    try {
      const metrics = JSON.parse(msg.slice('__SHAOBING_ASSETS__:'.length))
      store.updateUserAssets(metrics)
    } catch {
      // ignore
    }
  }
}

function handleWillNavigate(e: any): void {
  const url = String(e.url || '')
  try {
    const u = new URL(url)
    if (u.origin === 'https://linux.sb') {
      if (/^\/(login|signin|register|signup)/i.test(u.pathname)) {
        store.openUrlInReader('登录 · 烧饼社区', url, true)
        return
      }
      if (
        store.lockFeedToRight &&
        /^\/(topic|user|direct_messages|topic_edit|profile|leaderboard)\b/i.test(u.pathname)
      ) {
        store.openUrlInReader('烧饼社区', url)
        return
      }
    }
  } catch {
    // ignore
  }
  showMask()
}

function handleDidNavigate(e: any): void {
  const url = String(e.url || '')
  currentFeedUrl.value = url
  try {
    const u = new URL(url)
    if (u.origin === 'https://linux.sb') {
      if (/^\/(login|signin|register|signup)/i.test(u.pathname)) {
        store.openUrlInReader('登录 · 烧饼社区', url, true)
        feedWebviewRef.value?.goBack?.()
        return
      }
      if (
        store.lockFeedToRight &&
        /^\/(topic|user|direct_messages|topic_edit|profile|leaderboard)\b/i.test(u.pathname)
      ) {
        const title = feedWebviewRef.value?.getTitle?.() || '烧饼社区'
        store.openUrlInReader(title, url)
        feedWebviewRef.value?.goBack?.()
      }
    }
  } catch {
    // ignore
  }
}

async function handleDomReady(): Promise<void> {
  insertedCssKey = ''
  loadError.value = ''
  try {
    feedWebviewRef.value?.setZoomFactor?.(store.zoomFactor)
  } catch {
    // ignore
  }
  await applyPurifyAndHooks(false)
  hideMaskSoon()
  isLoading.value = false
  void store.refreshAuthStatus()
}

function handleStartLoading(): void {
  isLoading.value = true
  loadError.value = ''
}

function handleStopLoading(): void {
  isLoading.value = false
  hideMaskSoon()
}

function handleFailLoad(e: any): void {
  if (!e?.isMainFrame) return
  if (Number(e.errorCode) === -3) return
  isLoading.value = false
  hideMaskSoon()
  loadError.value = String(e.errorDescription || '网络连接异常，请检查网络或代理设置')
}

function handleBack(): void {
  showMask()
  feedWebviewRef.value?.goBack?.()
}

function handleReload(): void {
  showMask()
  feedWebviewRef.value?.reload?.()
}

function handleOpenKeywordFilter(): void {
  try {
    feedWebviewRef.value?.executeJavaScript?.(
      `document.querySelector('button.home-keyword-filter-button')?.click();`
    )
  } catch {
    // ignore
  }
}

async function runSiteSearch(rawQuery: string): Promise<void> {
  const q = rawQuery.trim()
  if (q.length < 2) {
    searchHint.value = '请输入至少 2 个字符'
    window.setTimeout(() => {
      searchHint.value = ''
    }, 1800)
    return
  }
  searchHint.value = ''
  const wv = feedWebviewRef.value
  if (!wv) return
  showMask()
  try {
    const submitted = await wv.executeJavaScript(`
      (function() {
        const form = document.querySelector('form.meilisearch-search-top-form');
        if (!form) return false;
        const input = form.querySelector('input[name="q"]');
        if (input) input.value = ${JSON.stringify(q)};
        form.submit();
        return true;
      })();
    `)
    if (!submitted) {
      wv.loadURL?.(`https://linux.sb/meilisearch_search?q=${encodeURIComponent(q)}`)
    }
  } catch {
    wv.loadURL?.(`https://linux.sb/meilisearch_search?q=${encodeURIComponent(q)}`)
  }
}

function handleSearchSubmit(): void {
  void runSiteSearch(searchText.value)
}

function handleClearSearch(): void {
  searchText.value = ''
  searchHint.value = ''
  store.selectBoard('all')
}

watch(
  [() => store.effectiveTheme, () => store.skin],
  () => {
    void applyPurifyAndHooks(true)
  }
)

watch(
  () => store.zoomFactor,
  (z) => {
    try {
      feedWebviewRef.value?.setZoomFactor?.(z)
    } catch {
      // ignore
    }
  }
)

watch(
  () => store.searchFocusCounter,
  () => {
    void nextTick(() => {
      searchInputRef.value?.focus()
      searchInputRef.value?.select()
    })
  }
)

watch(
  () => store.searchTriggerCounter,
  () => {
    if (store.pendingSearchQuery) {
      searchText.value = store.pendingSearchQuery
      void runSiteSearch(store.pendingSearchQuery)
    }
  }
)

watch(
  () => store.lockFeedToRight,
  (val) => {
    try {
      feedWebviewRef.value?.executeJavaScript?.(
        `window.__SHAOBING_LOCK_RIGHT__ = ${val ? 'true' : 'false'};`
      )
    } catch {
      // ignore
    }
  }
)

watch(
  () => store.feedReloadCounter,
  () => {
    const wv = feedWebviewRef.value
    if (!wv) return
    showMask()
    if (store.feedUrl && store.feedUrl !== currentFeedUrl.value) {
      wv.loadURL?.(store.feedUrl)
    } else {
      wv.reload?.()
    }
  }
)

onMounted(() => {
  const wv = feedWebviewRef.value
  if (!wv) return
  wv.addEventListener('dom-ready', handleDomReady)
  wv.addEventListener('will-navigate', handleWillNavigate)
  wv.addEventListener('did-start-loading', handleStartLoading)
  wv.addEventListener('did-stop-loading', handleStopLoading)
  wv.addEventListener('console-message', handleConsoleMessage)
  wv.addEventListener('did-navigate', handleDidNavigate)
  wv.addEventListener('did-navigate-in-page', handleDidNavigate)
  wv.addEventListener('did-fail-load', handleFailLoad)
})

onUnmounted(() => {
  if (maskFallbackTimer !== null) window.clearTimeout(maskFallbackTimer)
  const wv = feedWebviewRef.value
  if (!wv) return
  wv.removeEventListener('dom-ready', handleDomReady)
  wv.removeEventListener('will-navigate', handleWillNavigate)
  wv.removeEventListener('did-start-loading', handleStartLoading)
  wv.removeEventListener('did-stop-loading', handleStopLoading)
  wv.removeEventListener('console-message', handleConsoleMessage)
  wv.removeEventListener('did-navigate', handleDidNavigate)
  wv.removeEventListener('did-navigate-in-page', handleDidNavigate)
  wv.removeEventListener('did-fail-load', handleFailLoad)
})
</script>

<template>
  <section class="flex h-full flex-col border-r border-lindo-border bg-lindo-bg">
    <!-- Row 1: Current Board Title + Compact Controls -->
    <header class="drag-region flex h-11 shrink-0 items-center justify-between px-3">
      <div class="flex min-w-0 items-center gap-2">
        <span class="truncate text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
          {{ store.activeBoard.name === '全部' ? '烧饼社区' : store.activeBoard.name }}
        </span>
        <span
          v-if="store.activeBoard.name !== '全部'"
          class="rounded bg-lindo-accentSoft px-1.5 py-0.5 text-[10px] font-medium text-lindo-accent"
        >
          板块
        </span>
      </div>

      <div class="no-drag flex items-center gap-0.5">
        <button
          class="rounded-lg p-1.5 text-zinc-500 transition hover:bg-lindo-hover hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          title="后退"
          @click="handleBack"
        >
          <ArrowLeft class="h-3.5 w-3.5" />
        </button>

        <button
          class="rounded-lg p-1.5 text-zinc-500 transition hover:bg-lindo-hover hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          title="刷新列表"
          @click="handleReload"
        >
          <RefreshCw
            class="h-3.5 w-3.5"
            :class="{ 'animate-spin text-lindo-accent': isLoading }"
          />
        </button>

        <button
          class="rounded-lg p-1.5 text-zinc-500 transition hover:bg-lindo-hover hover:text-lindo-accent dark:text-zinc-400"
          title="帖子列表屏蔽设置"
          @click="handleOpenKeywordFilter"
        >
          <SlidersHorizontal class="h-3.5 w-3.5" />
        </button>

        <button
          class="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition"
          :class="
            store.lockFeedToRight
              ? 'bg-lindo-accentSoft text-lindo-accent'
              : 'text-zinc-400 hover:bg-lindo-hover'
          "
          title="开启后：点帖子自动在右侧阅读器打开，不丢列表位置"
          @click="store.lockFeedToRight = !store.lockFeedToRight"
        >
          <Link2 class="h-3.5 w-3.5" />
          <span>右屏联动</span>
        </button>
      </div>
    </header>

    <!-- Row 1.5: Native In-App Search Bar (Ctrl+K) -->
    <form class="px-2.5 pb-1.5" @submit.prevent="handleSearchSubmit">
      <div
        class="flex items-center gap-1.5 rounded-xl border border-lindo-border bg-lindo-rail/80 px-2.5 py-1.5 transition focus-within:border-lindo-accent/60"
      >
        <Search class="h-3.5 w-3.5 shrink-0 text-zinc-400" />
        <input
          ref="searchInputRef"
          v-model="searchText"
          type="text"
          placeholder="站内搜索帖子 (Ctrl+K)..."
          class="w-full bg-transparent text-xs text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
        />
        <button
          v-if="searchText"
          type="button"
          class="rounded p-0.5 text-zinc-400 hover:bg-lindo-hover hover:text-zinc-200"
          title="清空并返回全部"
          @click="handleClearSearch"
        >
          <X class="h-3 w-3" />
        </button>
        <kbd
          v-else
          class="hidden shrink-0 rounded border border-lindo-border bg-lindo-card px-1.5 py-0.5 font-mono text-[9.5px] text-zinc-400 sm:inline-block"
        >
          Ctrl+K
        </kbd>
      </div>
      <div v-if="searchHint" class="mt-1 px-1 text-[10.5px] text-amber-500">
        {{ searchHint }}
      </div>
    </form>

    <!-- Row 2: Native EXE Sort Tabs -->
    <div
      class="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-lindo-border px-2.5 pb-2 pt-0.5"
    >
      <button
        v-for="tab in FEED_SORT_TABS"
        :key="tab.id"
        class="shrink-0 rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors"
        :class="
          store.activeSortId === tab.id
            ? 'bg-lindo-accentSoft font-semibold text-lindo-accent'
            : 'text-zinc-500 hover:bg-lindo-hover hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
        "
        @click="store.selectSortTab(tab.id)"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- Pure Post Feed WebView -->
    <div class="relative flex flex-1 overflow-hidden bg-lindo-bg">
      <webview
        ref="feedWebviewRef"
        :src="LINUXSB_HOME"
        partition="persist:linuxsb"
        class="h-full w-full flex-1 bg-lindo-bg"
      />

      <div
        v-if="loadError"
        class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-lindo-bg px-6 text-center"
      >
        <WifiOff class="h-8 w-8 text-zinc-400" />
        <div class="space-y-1">
          <div class="text-xs font-bold text-zinc-900 dark:text-zinc-100">帖子列表加载失败</div>
          <div class="max-w-[260px] break-all text-[11px] text-zinc-400">{{ loadError }}</div>
        </div>
        <button
          class="flex items-center gap-1.5 rounded-xl bg-lindo-accent px-3.5 py-1.5 text-xs font-bold text-lindo-accentFg transition hover:opacity-90"
          @click="handleReload"
        >
          <RefreshCw class="h-3.5 w-3.5" />
          <span>重新加载</span>
        </button>
      </div>

      <div
        class="pointer-events-none absolute inset-0 flex items-center justify-center bg-lindo-bg transition-opacity duration-150"
        :class="isMaskVisible ? 'opacity-100' : 'opacity-0'"
      >
        <div class="flex items-center gap-2 text-xs text-zinc-400">
          <RefreshCw class="h-4 w-4 animate-spin text-lindo-accent" />
          <span>加载中...</span>
        </div>
      </div>
    </div>
  </section>
</template>
