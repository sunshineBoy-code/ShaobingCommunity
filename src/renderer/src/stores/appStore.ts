import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import type {
  AppPreferences,
  AuthStatus,
  BossKeyConfig,
  BossKeyResult,
  DownloadToastItem,
  NavSection,
  PureSkinId,
  RadarConfig,
  RadarHit,
  ReaderTab,
  ReadingHistoryItem,
  SettingsTabId,
  SpaceLinkItem,
  ThemeMode,
  UpdateState,
  UserAssetMetric
} from '../../../shared/types'
import { FEED_SORT_TABS, FORUM_BOARDS } from '../data/mockData'
import { getSkinDefinition, getSkinPalette } from '../data/themes'
import { groupSpaceLinks } from '../data/spaceGroups'

const THEME_STORAGE_KEY = 'shaobing:theme'
const SKIN_STORAGE_KEY = 'shaobing:skin'
const PROFILE_STORAGE_KEY = 'shaobing:profile_cache'
const SPACE_LINKS_KEY = 'shaobing:space_links_cache'
const USER_ASSETS_KEY = 'shaobing:user_assets_cache'
const READING_HISTORY_KEY = 'shaobing:reading_history'
const RAIL_COLLAPSED_KEY = 'shaobing:rail_collapsed'
const ZOOM_STORAGE_KEY = 'shaobing:zoom_factor'
const RESTORE_TABS_KEY = 'shaobing:restore_tabs'
const SAVED_TABS_KEY = 'shaobing:saved_tabs'

export const LINUXSB_HOME = 'https://linux.sb/'
export const LINUXSB_LOGIN = 'https://linux.sb/login'
export const LINUXSB_PROFILE = 'https://linux.sb/profile'
export const LINUXSB_NEW_TOPIC = 'https://linux.sb/topic_edit'
export const LINUXSB_DM = 'https://linux.sb/direct_messages'
export const LINUXSB_LEADERBOARD = 'https://linux.sb/leaderboard?type=points'

interface CachedProfile {
  username?: string
  avatar?: string
  profileUrl?: string
  notificationsUrl?: string
}

function loadCachedProfile(): CachedProfile {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) || '{}') as CachedProfile
  } catch {
    return {}
  }
}

function loadCachedSpaceLinks(): SpaceLinkItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(SPACE_LINKS_KEY) || '[]')
    return Array.isArray(parsed) ? (parsed as SpaceLinkItem[]) : []
  } catch {
    return []
  }
}

function loadCachedAssets(): UserAssetMetric[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(USER_ASSETS_KEY) || '[]')
    return Array.isArray(parsed) ? (parsed as UserAssetMetric[]) : []
  } catch {
    return []
  }
}

function loadReadingHistory(): ReadingHistoryItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(READING_HISTORY_KEY) || '[]')
    return Array.isArray(parsed) ? (parsed as ReadingHistoryItem[]).slice(0, 100) : []
  } catch {
    return []
  }
}

function loadZoomFactor(): number {
  try {
    const val = Number(localStorage.getItem(ZOOM_STORAGE_KEY))
    if (Number.isFinite(val) && val >= 0.75 && val <= 1.5) {
      return Math.round(val * 100) / 100
    }
  } catch {
    // ignore
  }
  return 1
}

function loadRestoreTabsFlag(): boolean {
  const raw = localStorage.getItem(RESTORE_TABS_KEY)
  return raw === null ? true : raw === '1'
}

function loadSavedTabs(shouldRestore: boolean): { tabs: ReaderTab[]; activeKey: string } {
  if (!shouldRestore) return { tabs: [], activeKey: '' }
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_TABS_KEY) || '{}') as {
      tabs?: ReaderTab[]
      activeKey?: string
    }
    const now = Date.now()
    const list = Array.isArray(raw.tabs)
      ? raw.tabs
          .filter((t) => t && t.key && t.url && !t.isLogin)
          .slice(0, 12)
          .map((t) => ({
            ...t,
            pinned: Boolean(t.pinned),
            sleeping: false,
            lastActiveAt: now
          }))
      : []
    // Ensure pinned tabs stay ordered at the front
    list.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
    const activeKey =
      raw.activeKey && list.some((t) => t.key === raw.activeKey)
        ? raw.activeKey
        : list[list.length - 1]?.key || ''
    // Lazy-load non-active, non-pinned restored tabs to avoid a startup webview storm
    for (const t of list) {
      t.sleeping = t.key !== activeKey && !t.pinned
    }
    return { tabs: list, activeKey }
  } catch {
    return { tabs: [], activeKey: '' }
  }
}

export const useAppStore = defineStore('app', () => {
  const theme = ref<ThemeMode>((localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode) || 'dark')
  const skin = ref<PureSkinId>((localStorage.getItem(SKIN_STORAGE_KEY) as PureSkinId) || 'native')
  const alwaysOnTop = ref(false)
  const railCollapsed = ref(localStorage.getItem(RAIL_COLLAPSED_KEY) === '1')
  const settingsModalOpen = ref(false)
  const settingsModalTab = ref<SettingsTabId>('theme')
  const spacePopoverOpen = ref(false)
  const historyPopoverOpen = ref(false)
  const bossKey = ref<BossKeyConfig>({ enabled: true, accelerator: 'Alt+Q' })

  const preferences = ref<AppPreferences>({
    disableHardwareAcceleration: false,
    closeToTray: false,
    desktopNotifications: true,
    openAtLogin: false,
    windowOpacity: 1,
    disguiseEnabled: false,
    disguiseTitle: '文档阅读器',
    tabSleepEnabled: true,
    tabSleepMinutes: 10
  })
  const compatModeChanged = ref(false)

  const radarConfig = ref<RadarConfig>({
    enabled: false,
    intervalMinutes: 2,
    keywords: ['随机红包', '抽奖中', 'Claude', 'VPS', '100%可用'],
    excludeKeywords: []
  })
  const radarHits = ref<RadarHit[]>([])
  const radarScanning = ref(false)
  const downloads = ref<DownloadToastItem[]>([])

  const zoomFactor = ref<number>(loadZoomFactor())
  const restoreTabs = ref<boolean>(loadRestoreTabsFlag())
  const pendingSearchQuery = ref('')
  const searchTriggerCounter = ref(0)
  const searchFocusCounter = ref(0)
  const findInPageTriggerCounter = ref(0)

  const activeSection = ref<NavSection>('board')
  const activeBoardId = ref<string>('all')
  const activeSortId = ref<string>('comment')
  const feedUrl = ref<string>(LINUXSB_HOME)
  const feedReloadCounter = ref(0)
  const lockFeedToRight = ref(true)

  const restored = loadSavedTabs(restoreTabs.value)
  const tabs = ref<ReaderTab[]>(restored.tabs)
  const activeTabKey = ref<string>(restored.activeKey)
  const recentlyClosedTabs = ref<Array<Pick<ReaderTab, 'title' | 'url' | 'isPromos'>>>([])
  const spaceLinks = ref<SpaceLinkItem[]>(loadCachedSpaceLinks())
  const userAssets = ref<UserAssetMetric[]>(loadCachedAssets())
  const readingHistory = ref<ReadingHistoryItem[]>(loadReadingHistory())

  const cached = loadCachedProfile()
  const authStatus = ref<AuthStatus>({
    loggedIn: Boolean(cached.avatar || cached.username),
    username: cached.username,
    avatar: cached.avatar,
    profileUrl: cached.profileUrl,
    notificationsUrl: cached.notificationsUrl,
    unreadCount: 0,
    cookieCount: 0
  })

  const appVersion = ref('1.0.10')
  const updateState = ref<UpdateState>({
    status: 'idle',
    currentVersion: '1.0.10'
  })

  const activeTab = computed(() => tabs.value.find((t) => t.key === activeTabKey.value) || null)
  const activeBoard = computed(
    () => FORUM_BOARDS.find((b) => b.id === activeBoardId.value) || FORUM_BOARDS[0]
  )
  const currentSkinDef = computed(() => getSkinDefinition(skin.value))
  const effectiveTheme = computed<ThemeMode>(() =>
    currentSkinDef.value.darkOnly ? 'dark' : theme.value
  )
  const hasUpdateReady = computed(
    () => updateState.value.status === 'available' || updateState.value.status === 'downloaded'
  )
  const groupedSpaceItems = computed(() =>
    groupSpaceLinks(spaceLinks.value, authStatus.value.userId)
  )
  const totalSpaceCount = computed(() =>
    groupedSpaceItems.value.reduce((acc, g) => acc + g.items.length, 0)
  )
  const canReopenClosedTab = computed(() => recentlyClosedTabs.value.length > 0)

  // Persist open tabs cleanly whenever tabs change
  watch(
    [tabs, activeTabKey, restoreTabs],
    () => {
      try {
        if (!restoreTabs.value) {
          localStorage.removeItem(SAVED_TABS_KEY)
          return
        }
        const serializable = tabs.value
          .filter((t) => !t.isLogin)
          .slice(0, 12)
          .map((t) => ({
            key: t.key,
            title: t.title,
            url: t.url,
            isPromos: t.isPromos,
            pinned: t.pinned
          }))
        localStorage.setItem(
          SAVED_TABS_KEY,
          JSON.stringify({ tabs: serializable, activeKey: activeTabKey.value })
        )
      } catch {
        // ignore
      }
    },
    { deep: true }
  )

  function syncDocumentTitle(): void {
    document.title =
      preferences.value.disguiseEnabled && preferences.value.disguiseTitle
        ? preferences.value.disguiseTitle
        : '烧饼社区'
  }

  function toggleRailCollapsed(): void {
    railCollapsed.value = !railCollapsed.value
    try {
      localStorage.setItem(RAIL_COLLAPSED_KEY, railCollapsed.value ? '1' : '0')
    } catch {
      // ignore
    }
  }

  function applyThemeToDom(): void {
    const mode = effectiveTheme.value
    const palette = getSkinPalette(skin.value, mode)
    const root = document.documentElement

    if (mode === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }

    root.style.setProperty('--shell-bg', palette.bg)
    root.style.setProperty('--shell-rail', palette.rail)
    root.style.setProperty('--shell-panel', palette.panel)
    root.style.setProperty('--shell-card', palette.card)
    root.style.setProperty('--shell-hover', palette.hover)
    root.style.setProperty('--shell-border', palette.border)
    root.style.setProperty('--shell-accent', palette.accent)
    root.style.setProperty('--shell-accent-soft', palette.accentSoft)
    root.style.setProperty('--shell-accent-fg', palette.accentFg)

    void window.shaobing?.setNativeTheme(mode)
  }

  function setTheme(mode: ThemeMode): void {
    theme.value = mode
    localStorage.setItem(THEME_STORAGE_KEY, mode)
    applyThemeToDom()
  }

  function toggleTheme(): void {
    if (currentSkinDef.value.darkOnly) {
      skin.value = 'native'
      localStorage.setItem(SKIN_STORAGE_KEY, 'native')
      setTheme('light')
      return
    }
    setTheme(theme.value === 'dark' ? 'light' : 'dark')
  }

  function setSkin(nextSkin: PureSkinId): void {
    skin.value = nextSkin
    localStorage.setItem(SKIN_STORAGE_KEY, nextSkin)
    if (getSkinDefinition(nextSkin).darkOnly) {
      theme.value = 'dark'
      localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    }
    applyThemeToDom()
  }

  function setZoomFactor(val: number): void {
    const clamped = Math.round(Math.min(1.5, Math.max(0.75, val)) * 100) / 100
    zoomFactor.value = clamped
    try {
      localStorage.setItem(ZOOM_STORAGE_KEY, String(clamped))
    } catch {
      // ignore
    }
  }

  function zoomIn(): void {
    setZoomFactor(zoomFactor.value + 0.05)
  }

  function zoomOut(): void {
    setZoomFactor(zoomFactor.value - 0.05)
  }

  function resetZoom(): void {
    setZoomFactor(1)
  }

  function toggleRestoreTabs(): void {
    restoreTabs.value = !restoreTabs.value
    try {
      localStorage.setItem(RESTORE_TABS_KEY, restoreTabs.value ? '1' : '0')
    } catch {
      // ignore
    }
  }

  function focusSearchInput(): void {
    searchFocusCounter.value += 1
  }

  function triggerSearch(query: string): void {
    const clean = query.trim()
    if (clean.length < 2) return
    pendingSearchQuery.value = clean
    searchTriggerCounter.value += 1
  }

  function triggerFindInPage(): void {
    if (!activeTab.value) return
    findInPageTriggerCounter.value += 1
  }

  function openSettingsModal(tab: SettingsTabId = 'theme'): void {
    spacePopoverOpen.value = false
    historyPopoverOpen.value = false
    settingsModalTab.value = tab
    settingsModalOpen.value = true
  }

  async function toggleAlwaysOnTop(): Promise<void> {
    if (!window.shaobing) return
    alwaysOnTop.value = await window.shaobing.windowSetAlwaysOnTop(!alwaysOnTop.value)
  }

  function selectBoard(boardId: string): void {
    const board = FORUM_BOARDS.find((b) => b.id === boardId) || FORUM_BOARDS[0]
    activeSection.value = 'board'
    activeBoardId.value = board.id
    activeSortId.value = board.id === 'all' ? 'comment' : ''
    navigateFeed(board.url)
  }

  function selectSortTab(sortId: string): void {
    const item = FEED_SORT_TABS.find((t) => t.id === sortId)
    if (!item) return
    activeSection.value = 'board'
    activeBoardId.value = 'all'
    activeSortId.value = item.id
    navigateFeed(item.url)
  }

  function navigateFeed(url: string): void {
    feedUrl.value = url
    feedReloadCounter.value += 1
  }

  function triggerFeedReload(): void {
    feedReloadCounter.value += 1
  }

  function persistReadingHistory(): void {
    try {
      localStorage.setItem(READING_HISTORY_KEY, JSON.stringify(readingHistory.value.slice(0, 100)))
    } catch {
      // ignore
    }
  }

  function recordHistory(title: string, url: string): void {
    const cleanUrl = (url || '').trim()
    const cleanTitle = (title || '').trim()
    if (!cleanUrl || !cleanUrl.startsWith('https://linux.sb/')) return
    if (/^https:\/\/linux\.sb\/(login|signin|register|signup|\?|$)/i.test(cleanUrl)) return
    if (!cleanTitle || cleanTitle === '烧饼社区' || cleanTitle === '推广领积分') return

    const filtered = readingHistory.value.filter((item) => item.url !== cleanUrl)
    readingHistory.value = [
      { url: cleanUrl, title: cleanTitle.slice(0, 120), visitedAt: Date.now() },
      ...filtered
    ].slice(0, 100)
    persistReadingHistory()
  }

  function removeHistoryItem(url: string): void {
    readingHistory.value = readingHistory.value.filter((i) => i.url !== url)
    persistReadingHistory()
  }

  function clearHistory(): void {
    readingHistory.value = []
    persistReadingHistory()
  }

  function activateTab(key: string): void {
    const target = tabs.value.find((t) => t.key === key)
    if (!target) return
    target.sleeping = false
    target.lastActiveAt = Date.now()
    activeTabKey.value = key
  }

  function sortTabsPinnedFirst(): void {
    const pinned = tabs.value.filter((t) => t.pinned)
    const normal = tabs.value.filter((t) => !t.pinned)
    tabs.value = [...pinned, ...normal]
  }

  function togglePinTab(key: string): void {
    const tab = tabs.value.find((t) => t.key === key)
    if (!tab || tab.isLogin) return
    tab.pinned = !tab.pinned
    if (tab.pinned) {
      tab.sleeping = false
      tab.lastActiveAt = Date.now()
    }
    sortTabsPinnedFirst()
  }

  function openUrlInReader(title: string, url: string, isLogin = false): void {
    const normalized = url.trim()
    if (!normalized) return

    const existing = tabs.value.find((t) => t.url === normalized || (isLogin && t.isLogin))
    if (existing) {
      existing.url = normalized
      existing.sleeping = false
      existing.lastActiveAt = Date.now()
      if (title && title !== '烧饼社区') {
        existing.title = title
      }
      activeTabKey.value = existing.key
    } else {
      const MAX_OPEN_TABS = 12
      if (tabs.value.length >= MAX_OPEN_TABS) {
        const evictIdx = tabs.value.findIndex(
          (t) => t.key !== activeTabKey.value && !t.isLogin && !t.pinned
        )
        if (evictIdx !== -1) {
          tabs.value.splice(evictIdx, 1)
        }
      }
      const key = isLogin
        ? 'tab-login'
        : `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      tabs.value.push({
        key,
        title: title || '烧饼社区',
        url: normalized,
        isLogin,
        pinned: false,
        sleeping: false,
        lastActiveAt: Date.now()
      })
      activeTabKey.value = key
    }

    if (!isLogin) {
      recordHistory(title, normalized)
    }
  }

  function openLoginInline(): void {
    activeSection.value = 'login'
    openUrlInReader('登录 · 烧饼社区', LINUXSB_LOGIN, true)
  }

  function openProfileCenter(): void {
    if (authStatus.value.loggedIn) {
      activeSection.value = 'profile'
      openUrlInReader('个人中心', LINUXSB_PROFILE)
    } else {
      openLoginInline()
    }
  }

  function openUserHomePage(): void {
    if (authStatus.value.loggedIn && authStatus.value.profileUrl) {
      activeSection.value = 'space'
      openUrlInReader(
        authStatus.value.username ? `${authStatus.value.username} · 主页` : '我的主页',
        authStatus.value.profileUrl
      )
    } else {
      openProfileCenter()
    }
  }

  function openNewTopicInline(): void {
    if (authStatus.value.loggedIn) {
      openUrlInReader('发布新帖', LINUXSB_NEW_TOPIC)
    } else {
      openLoginInline()
    }
  }

  function openNotificationsInline(): void {
    const url =
      authStatus.value.notificationsUrl ||
      (authStatus.value.userId
        ? `https://linux.sb/user/${authStatus.value.userId}?tab=notifications`
        : '')
    if (url) {
      activeSection.value = 'notifications'
      openUrlInReader('我的通知', url)
    } else {
      openLoginInline()
    }
  }

  function openDirectMessagesInline(): void {
    if (authStatus.value.loggedIn) {
      activeSection.value = 'messages'
      const dm = spaceLinks.value.find((i) => i.label.includes('私信'))
      openUrlInReader('我的私信', dm?.url || LINUXSB_DM)
    } else {
      openLoginInline()
    }
  }

  function openFavoritesInline(): void {
    if (authStatus.value.loggedIn) {
      activeSection.value = 'favorites'
      const fav = spaceLinks.value.find((i) => i.label.includes('收藏'))
      const fallback = authStatus.value.userId
        ? `https://linux.sb/user/${authStatus.value.userId}?tab=favorites`
        : LINUXSB_PROFILE
      openUrlInReader('我的收藏', fav?.url || fallback)
    } else {
      openLoginInline()
    }
  }

  function openPromotionsInline(): void {
    activeSection.value = 'promos'
    const existing = tabs.value.find((t) => t.isPromos)
    if (existing) {
      activateTab(existing.key)
      return
    }
    const key = 'tab-promos'
    tabs.value.push({
      key,
      title: '推广领积分',
      url: LINUXSB_HOME,
      isPromos: true,
      pinned: false,
      sleeping: false,
      lastActiveAt: Date.now()
    })
    activeTabKey.value = key
  }

  function openLeaderboardInline(): void {
    activeSection.value = 'leaderboard'
    const existing = tabs.value.find((t) => {
      try {
        const u = new URL(t.url)
        return u.origin === 'https://linux.sb' && u.pathname.startsWith('/leaderboard')
      } catch {
        return false
      }
    })
    if (existing) {
      activateTab(existing.key)
      return
    }
    openUrlInReader('用户榜单', LINUXSB_LEADERBOARD)
  }

  function openSpaceItem(label: string, url: string): void {
    spacePopoverOpen.value = false
    if (!authStatus.value.loggedIn) {
      openLoginInline()
      return
    }
    activeSection.value = 'space'
    openUrlInReader(label, url)
  }

  function toggleSpacePopover(force?: boolean): void {
    const next = typeof force === 'boolean' ? force : !spacePopoverOpen.value
    if (next) historyPopoverOpen.value = false
    spacePopoverOpen.value = next
  }

  function toggleHistoryPopover(force?: boolean): void {
    const next = typeof force === 'boolean' ? force : !historyPopoverOpen.value
    if (next) spacePopoverOpen.value = false
    historyPopoverOpen.value = next
  }

  function updateSpaceLinks(links: SpaceLinkItem[]): void {
    if (!Array.isArray(links) || links.length === 0) return
    spaceLinks.value = links
    try {
      localStorage.setItem(SPACE_LINKS_KEY, JSON.stringify(links))
    } catch {
      // ignore
    }
  }

  function updateUserAssets(metrics: UserAssetMetric[]): void {
    if (!Array.isArray(metrics) || metrics.length === 0) return
    const map = new Map<string, UserAssetMetric>()
    for (const prev of userAssets.value) {
      map.set(prev.label, prev)
    }
    for (const item of metrics) {
      if (item.label && item.value) {
        map.set(item.label, { ...map.get(item.label), ...item })
      }
    }
    userAssets.value = Array.from(map.values()).slice(0, 6)
    try {
      localStorage.setItem(USER_ASSETS_KEY, JSON.stringify(userAssets.value))
    } catch {
      // ignore
    }
  }

  function updateUserProfile(profile: CachedProfile): void {
    const hasData = Boolean(profile.avatar || profile.username || profile.profileUrl)
    if (!hasData) return

    authStatus.value = {
      ...authStatus.value,
      loggedIn: true,
      username: profile.username || authStatus.value.username,
      avatar: profile.avatar || authStatus.value.avatar,
      profileUrl: profile.profileUrl || authStatus.value.profileUrl,
      notificationsUrl: profile.notificationsUrl || authStatus.value.notificationsUrl
    }

    try {
      localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify({
          username: authStatus.value.username,
          avatar: authStatus.value.avatar,
          profileUrl: authStatus.value.profileUrl,
          notificationsUrl: authStatus.value.notificationsUrl
        })
      )
    } catch {
      // ignore
    }
  }

  function updateTabMeta(key: string, patch: { title?: string; url?: string }): void {
    const tab = tabs.value.find((t) => t.key === key)
    if (!tab) return
    if (patch.title) tab.title = patch.title
    if (patch.url) tab.url = patch.url
    if (!tab.isLogin && !tab.isPromos && tab.title && tab.url) {
      recordHistory(tab.title, tab.url)
    }
  }

  function pushClosedTab(tab: ReaderTab): void {
    if (tab.isLogin) return
    recentlyClosedTabs.value = [
      { title: tab.title, url: tab.url, isPromos: tab.isPromos },
      ...recentlyClosedTabs.value.filter((item) => item.url !== tab.url)
    ].slice(0, 20)
  }

  function closeTab(key: string, allowPinned = true): void {
    const idx = tabs.value.findIndex((t) => t.key === key)
    if (idx === -1) return
    const target = tabs.value[idx]
    if (target.pinned && !allowPinned) return
    pushClosedTab(target)
    tabs.value.splice(idx, 1)
    if (activeTabKey.value === key) {
      const next = tabs.value[Math.max(0, idx - 1)]
      if (next) {
        activateTab(next.key)
      } else {
        activeTabKey.value = ''
      }
    }
  }

  function reopenLastClosedTab(): void {
    const last = recentlyClosedTabs.value.shift()
    if (!last) return
    if (last.isPromos) {
      openPromotionsInline()
    } else {
      openUrlInReader(last.title, last.url)
    }
  }

  function switchTabByOffset(offset: number): void {
    if (tabs.value.length <= 1) return
    const curIdx = tabs.value.findIndex((t) => t.key === activeTabKey.value)
    const base = curIdx === -1 ? 0 : curIdx
    const nextIdx = (base + offset + tabs.value.length) % tabs.value.length
    activateTab(tabs.value[nextIdx].key)
  }

  function activateTabByIndex(oneBasedIndex: number): void {
    if (tabs.value.length === 0) return
    const targetIdx =
      oneBasedIndex >= 9
        ? tabs.value.length - 1
        : Math.min(tabs.value.length - 1, Math.max(0, oneBasedIndex - 1))
    const target = tabs.value[targetIdx]
    if (target) activateTab(target.key)
  }

  function reorderTab(fromKey: string, toKey: string): void {
    if (!fromKey || !toKey || fromKey === toKey) return
    const fromIdx = tabs.value.findIndex((t) => t.key === fromKey)
    const toIdx = tabs.value.findIndex((t) => t.key === toKey)
    if (fromIdx === -1 || toIdx === -1) return
    // Keep pinned and unpinned groups cleanly separated
    if (Boolean(tabs.value[fromIdx].pinned) !== Boolean(tabs.value[toIdx].pinned)) return
    const [moved] = tabs.value.splice(fromIdx, 1)
    tabs.value.splice(toIdx, 0, moved)
  }

  function closeLeftTabs(key: string): void {
    const idx = tabs.value.findIndex((t) => t.key === key)
    if (idx <= 0) return
    const toRemove = tabs.value.slice(0, idx).filter((t) => !t.pinned)
    if (toRemove.length === 0) return
    const removedKeys = new Set(toRemove.map((t) => t.key))
    for (const t of toRemove) pushClosedTab(t)
    tabs.value = tabs.value.filter((t) => !removedKeys.has(t.key))
    if (removedKeys.has(activeTabKey.value)) {
      activateTab(key)
    }
  }

  function closeRightTabs(key: string): void {
    const idx = tabs.value.findIndex((t) => t.key === key)
    if (idx === -1 || idx >= tabs.value.length - 1) return
    const toRemove = tabs.value.slice(idx + 1).filter((t) => !t.pinned)
    if (toRemove.length === 0) return
    const removedKeys = new Set(toRemove.map((t) => t.key))
    for (const t of toRemove) pushClosedTab(t)
    tabs.value = tabs.value.filter((t) => !removedKeys.has(t.key))
    if (removedKeys.has(activeTabKey.value)) {
      activateTab(key)
    }
  }

  function closeOtherTabs(key: string): void {
    const target = tabs.value.find((t) => t.key === key)
    if (!target) return
    const toRemove = tabs.value.filter((t) => t.key !== key && !t.pinned)
    for (const t of toRemove) pushClosedTab(t)
    tabs.value = tabs.value.filter((t) => t.key === key || t.pinned)
    activateTab(target.key)
  }

  function closeAllTabs(): void {
    const toRemove = tabs.value.filter((t) => !t.pinned)
    for (const t of toRemove) pushClosedTab(t)
    tabs.value = tabs.value.filter((t) => t.pinned)
    if (tabs.value.length > 0) {
      if (!tabs.value.some((t) => t.key === activeTabKey.value)) {
        activateTab(tabs.value[0].key)
      }
    } else {
      activeTabKey.value = ''
    }
  }

  function runTabSleepSweep(): void {
    if (!preferences.value.tabSleepEnabled) return
    const thresholdMs = Math.max(3, preferences.value.tabSleepMinutes || 10) * 60 * 1000
    const now = Date.now()
    for (const tab of tabs.value) {
      if (
        tab.key !== activeTabKey.value &&
        !tab.pinned &&
        !tab.isLogin &&
        !tab.sleeping &&
        now - (tab.lastActiveAt || now) >= thresholdMs
      ) {
        tab.sleeping = true
      }
    }
  }

  function wakeAllSleepingTabs(): void {
    const now = Date.now()
    for (const tab of tabs.value) {
      if (tab.sleeping) {
        tab.sleeping = false
        tab.lastActiveAt = now
      }
    }
  }

  async function saveBossKeyConfig(next: BossKeyConfig): Promise<BossKeyResult> {
    if (!window.shaobing) {
      bossKey.value = { ...next }
      return { ok: true, config: bossKey.value }
    }
    const res = await window.shaobing.setBossKeyConfig(next)
    bossKey.value = res.config
    return res
  }

  async function triggerBossKey(): Promise<void> {
    await window.shaobing?.triggerBossKey()
  }

  async function updatePreferences(patch: Partial<AppPreferences>): Promise<void> {
    if (!window.shaobing) {
      preferences.value = { ...preferences.value, ...patch }
      syncDocumentTitle()
      return
    }
    if (typeof patch.disableHardwareAcceleration === 'boolean') {
      compatModeChanged.value = true
    }
    preferences.value = await window.shaobing.setPreferences(patch)
    syncDocumentTitle()
    if (patch.tabSleepEnabled === false) {
      wakeAllSleepingTabs()
    }
  }

  async function saveRadarConfig(next: RadarConfig): Promise<void> {
    if (!window.shaobing) {
      radarConfig.value = { ...next }
      return
    }
    radarConfig.value = await window.shaobing.setRadarConfig(next)
  }

  async function scanRadarNow(): Promise<void> {
    if (!window.shaobing || radarScanning.value) return
    radarScanning.value = true
    try {
      radarHits.value = await window.shaobing.scanRadarNow()
    } finally {
      radarScanning.value = false
    }
  }

  async function clearRadarHits(): Promise<void> {
    radarHits.value = []
    await window.shaobing?.clearRadarHits()
  }

  function handleDownloadUpdate(item: DownloadToastItem): void {
    const idx = downloads.value.findIndex((d) => d.id === item.id)
    if (idx !== -1) {
      downloads.value.splice(idx, 1, item)
    } else {
      downloads.value = [item, ...downloads.value].slice(0, 4)
    }
    if (item.state === 'completed' || item.state === 'cancelled') {
      window.setTimeout(() => {
        dismissDownload(item.id)
      }, 15000)
    }
  }

  function dismissDownload(id: string): void {
    downloads.value = downloads.value.filter((d) => d.id !== id)
  }

  async function openDownloadedFile(filePath: string): Promise<void> {
    await window.shaobing?.openDownloadedFile(filePath)
  }

  async function showItemInFolder(filePath: string): Promise<void> {
    await window.shaobing?.showItemInFolder(filePath)
  }

  async function relaunchApp(): Promise<void> {
    await window.shaobing?.relaunchApp()
  }

  async function openLogDir(): Promise<void> {
    await window.shaobing?.openLogDir()
  }

  async function refreshAuthStatus(): Promise<void> {
    if (!window.shaobing) return
    const fresh = await window.shaobing.getAuthStatus()
    if (!fresh.loggedIn) {
      authStatus.value = {
        ...fresh,
        username: undefined,
        avatar: undefined,
        profileUrl: undefined,
        notificationsUrl: undefined
      }
      userAssets.value = []
      try {
        localStorage.removeItem(PROFILE_STORAGE_KEY)
        localStorage.removeItem(USER_ASSETS_KEY)
      } catch {
        // ignore
      }
      return
    }

    authStatus.value = {
      ...authStatus.value,
      ...fresh,
      username: fresh.username || authStatus.value.username,
      avatar: fresh.avatar || authStatus.value.avatar,
      profileUrl: fresh.profileUrl || authStatus.value.profileUrl,
      notificationsUrl: fresh.notificationsUrl || authStatus.value.notificationsUrl
    }
  }

  async function checkForUpdates(): Promise<void> {
    if (!window.shaobing) return
    updateState.value = await window.shaobing.checkForUpdates()
  }

  async function downloadUpdate(): Promise<void> {
    if (!window.shaobing) return
    await window.shaobing.downloadUpdate()
  }

  async function installUpdate(): Promise<void> {
    if (!window.shaobing) return
    await window.shaobing.installUpdate()
  }

  let authIntervalId: number | null = null
  let sleepIntervalId: number | null = null

  async function init(): Promise<void> {
    applyThemeToDom()
    if (!window.shaobing) return

    alwaysOnTop.value = await window.shaobing.windowGetAlwaysOnTop()
    appVersion.value = await window.shaobing.getAppVersion()
    bossKey.value = await window.shaobing.getBossKeyConfig()
    preferences.value = await window.shaobing.getPreferences()
    radarConfig.value = await window.shaobing.getRadarConfig()
    radarHits.value = await window.shaobing.getRadarHits()
    syncDocumentTitle()

    updateState.value = {
      status: 'idle',
      currentVersion: appVersion.value
    }

    window.shaobing.onOpenUrl(({ title, url }) => {
      openUrlInReader(title, url)
    })

    window.shaobing.onOpenSettings((tab) => {
      openSettingsModal(tab)
    })

    window.shaobing.onOpenNotifications(() => {
      openNotificationsInline()
    })

    window.shaobing.onTriggerSearch((query) => {
      triggerSearch(query)
    })

    window.shaobing.onUpdateState((state) => {
      updateState.value = state
    })

    window.shaobing.onRadarHits((hits) => {
      radarHits.value = hits
    })

    window.shaobing.onDownloadUpdate((item) => {
      handleDownloadUpdate(item)
    })

    await refreshAuthStatus()
    if (authIntervalId !== null) window.clearInterval(authIntervalId)
    if (sleepIntervalId !== null) window.clearInterval(sleepIntervalId)
    authIntervalId = window.setInterval(() => {
      void refreshAuthStatus()
    }, 60000)
    sleepIntervalId = window.setInterval(() => {
      runTabSleepSweep()
    }, 30000)
  }

  return {
    theme,
    skin,
    currentSkinDef,
    effectiveTheme,
    alwaysOnTop,
    railCollapsed,
    settingsModalOpen,
    settingsModalTab,
    spacePopoverOpen,
    historyPopoverOpen,
    bossKey,
    preferences,
    compatModeChanged,
    radarConfig,
    radarHits,
    radarScanning,
    downloads,
    zoomFactor,
    restoreTabs,
    pendingSearchQuery,
    searchTriggerCounter,
    searchFocusCounter,
    findInPageTriggerCounter,
    activeSection,
    activeBoardId,
    activeBoard,
    activeSortId,
    feedUrl,
    feedReloadCounter,
    lockFeedToRight,
    tabs,
    activeTabKey,
    activeTab,
    recentlyClosedTabs,
    canReopenClosedTab,
    spaceLinks,
    userAssets,
    readingHistory,
    groupedSpaceItems,
    totalSpaceCount,
    authStatus,
    appVersion,
    updateState,
    hasUpdateReady,
    toggleRailCollapsed,
    setTheme,
    toggleTheme,
    setSkin,
    setZoomFactor,
    zoomIn,
    zoomOut,
    resetZoom,
    toggleRestoreTabs,
    focusSearchInput,
    triggerSearch,
    triggerFindInPage,
    openSettingsModal,
    toggleAlwaysOnTop,
    selectBoard,
    selectSortTab,
    navigateFeed,
    triggerFeedReload,
    recordHistory,
    removeHistoryItem,
    clearHistory,
    activateTab,
    togglePinTab,
    openUrlInReader,
    openLoginInline,
    openProfileCenter,
    openUserHomePage,
    openNewTopicInline,
    openNotificationsInline,
    openDirectMessagesInline,
    openFavoritesInline,
    openPromotionsInline,
    openLeaderboardInline,
    openSpaceItem,
    toggleSpacePopover,
    toggleHistoryPopover,
    updateSpaceLinks,
    updateUserAssets,
    updateUserProfile,
    updateTabMeta,
    closeTab,
    reopenLastClosedTab,
    switchTabByOffset,
    activateTabByIndex,
    reorderTab,
    closeLeftTabs,
    closeRightTabs,
    closeOtherTabs,
    closeAllTabs,
    saveBossKeyConfig,
    triggerBossKey,
    updatePreferences,
    saveRadarConfig,
    scanRadarNow,
    clearRadarHits,
    dismissDownload,
    openDownloadedFile,
    showItemInFolder,
    relaunchApp,
    openLogDir,
    refreshAuthStatus,
    checkForUpdates,
    downloadUpdate,
    installUpdate,
    init
  }
})
