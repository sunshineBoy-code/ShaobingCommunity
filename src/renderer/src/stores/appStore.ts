import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import type {
  AppPreferences,
  AuthStatus,
  BossKeyConfig,
  BossKeyResult,
  NavSection,
  PureSkinId,
  ReaderTab,
  SettingsTabId,
  SpaceLinkItem,
  ThemeMode,
  UpdateState
} from '../../../shared/types'
import { FEED_SORT_TABS, FORUM_BOARDS } from '../data/mockData'
import { getSkinDefinition, getSkinPalette } from '../data/themes'
import { groupSpaceLinks } from '../data/spaceGroups'

const THEME_STORAGE_KEY = 'shaobing:theme'
const SKIN_STORAGE_KEY = 'shaobing:skin'
const PROFILE_STORAGE_KEY = 'shaobing:profile_cache'
const SPACE_LINKS_KEY = 'shaobing:space_links_cache'
const RAIL_COLLAPSED_KEY = 'shaobing:rail_collapsed'
const ZOOM_STORAGE_KEY = 'shaobing:zoom_factor'
const RESTORE_TABS_KEY = 'shaobing:restore_tabs'
const SAVED_TABS_KEY = 'shaobing:saved_tabs'

export const LINUXSB_HOME = 'https://linux.sb/'
export const LINUXSB_LOGIN = 'https://linux.sb/login'
export const LINUXSB_PROFILE = 'https://linux.sb/profile'
export const LINUXSB_NEW_TOPIC = 'https://linux.sb/topic_edit'
export const LINUXSB_DM = 'https://linux.sb/direct_messages'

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
    const list = Array.isArray(raw.tabs)
      ? raw.tabs
          .filter((t) => t && t.key && t.url && !t.isLogin)
          .slice(0, 12)
      : []
    const activeKey =
      raw.activeKey && list.some((t) => t.key === raw.activeKey)
        ? raw.activeKey
        : list[list.length - 1]?.key || ''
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
  const bossKey = ref<BossKeyConfig>({ enabled: true, accelerator: 'Alt+Q' })

  const preferences = ref<AppPreferences>({
    disableHardwareAcceleration: false,
    closeToTray: false,
    desktopNotifications: true,
    openAtLogin: false
  })
  const compatModeChanged = ref(false)

  const zoomFactor = ref<number>(loadZoomFactor())
  const restoreTabs = ref<boolean>(loadRestoreTabsFlag())
  const pendingSearchQuery = ref('')
  const searchTriggerCounter = ref(0)
  const searchFocusCounter = ref(0)

  const activeSection = ref<NavSection>('board')
  const activeBoardId = ref<string>('all')
  const activeSortId = ref<string>('comment')
  const feedUrl = ref<string>(LINUXSB_HOME)
  const feedReloadCounter = ref(0)
  const lockFeedToRight = ref(true)

  const restored = loadSavedTabs(restoreTabs.value)
  const tabs = ref<ReaderTab[]>(restored.tabs)
  const activeTabKey = ref<string>(restored.activeKey)
  const spaceLinks = ref<SpaceLinkItem[]>(loadCachedSpaceLinks())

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

  const appVersion = ref('1.0.3')
  const updateState = ref<UpdateState>({
    status: 'idle',
    currentVersion: '1.0.3'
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

  // Persist open tabs cleanly whenever tabs change
  watch(
    [tabs, activeTabKey, restoreTabs],
    () => {
      try {
        if (!restoreTabs.value) {
          localStorage.removeItem(SAVED_TABS_KEY)
          return
        }
        const serializable = tabs.value.filter((t) => !t.isLogin).slice(0, 12)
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

  function openSettingsModal(tab: SettingsTabId = 'theme'): void {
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

  function openUrlInReader(title: string, url: string, isLogin = false): void {
    const normalized = url.trim()
    if (!normalized) return

    const existing = tabs.value.find((t) => t.url === normalized || (isLogin && t.isLogin))
    if (existing) {
      existing.url = normalized
      if (title && title !== '烧饼社区') {
        existing.title = title
      }
      activeTabKey.value = existing.key
    } else {
      const MAX_OPEN_TABS = 12
      if (tabs.value.length >= MAX_OPEN_TABS) {
        const evictIdx = tabs.value.findIndex((t) => t.key !== activeTabKey.value && !t.isLogin)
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
        isLogin
      })
      activeTabKey.value = key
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
      activeTabKey.value = existing.key
      return
    }
    const key = 'tab-promos'
    tabs.value.push({
      key,
      title: '推广领积分',
      url: LINUXSB_HOME,
      isPromos: true
    })
    activeTabKey.value = key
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
    spacePopoverOpen.value = typeof force === 'boolean' ? force : !spacePopoverOpen.value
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
  }

  function closeTab(key: string): void {
    const idx = tabs.value.findIndex((t) => t.key === key)
    if (idx === -1) return
    tabs.value.splice(idx, 1)
    if (activeTabKey.value === key) {
      const next = tabs.value[Math.max(0, idx - 1)]
      activeTabKey.value = next ? next.key : ''
    }
  }

  function closeLeftTabs(key: string): void {
    const idx = tabs.value.findIndex((t) => t.key === key)
    if (idx <= 0) return
    const removedKeys = new Set(tabs.value.slice(0, idx).map((t) => t.key))
    tabs.value.splice(0, idx)
    if (removedKeys.has(activeTabKey.value)) {
      activeTabKey.value = key
    }
  }

  function closeRightTabs(key: string): void {
    const idx = tabs.value.findIndex((t) => t.key === key)
    if (idx === -1 || idx >= tabs.value.length - 1) return
    const removedKeys = new Set(tabs.value.slice(idx + 1).map((t) => t.key))
    tabs.value.splice(idx + 1)
    if (removedKeys.has(activeTabKey.value)) {
      activeTabKey.value = key
    }
  }

  function closeOtherTabs(key: string): void {
    const target = tabs.value.find((t) => t.key === key)
    if (!target) return
    tabs.value = [target]
    activeTabKey.value = target.key
  }

  function closeAllTabs(): void {
    tabs.value = []
    activeTabKey.value = ''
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
    if (!window.shaobing) return
    if (typeof patch.disableHardwareAcceleration === 'boolean') {
      compatModeChanged.value = true
    }
    preferences.value = await window.shaobing.setPreferences(patch)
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
      try {
        localStorage.removeItem(PROFILE_STORAGE_KEY)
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

  async function init(): Promise<void> {
    applyThemeToDom()
    if (!window.shaobing) return

    alwaysOnTop.value = await window.shaobing.windowGetAlwaysOnTop()
    appVersion.value = await window.shaobing.getAppVersion()
    bossKey.value = await window.shaobing.getBossKeyConfig()
    preferences.value = await window.shaobing.getPreferences()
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

    await refreshAuthStatus()
    window.setInterval(() => {
      void refreshAuthStatus()
    }, 60000)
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
    bossKey,
    preferences,
    compatModeChanged,
    zoomFactor,
    restoreTabs,
    pendingSearchQuery,
    searchTriggerCounter,
    searchFocusCounter,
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
    spaceLinks,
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
    openSettingsModal,
    toggleAlwaysOnTop,
    selectBoard,
    selectSortTab,
    navigateFeed,
    triggerFeedReload,
    openUrlInReader,
    openLoginInline,
    openProfileCenter,
    openUserHomePage,
    openNewTopicInline,
    openNotificationsInline,
    openDirectMessagesInline,
    openFavoritesInline,
    openPromotionsInline,
    openSpaceItem,
    toggleSpacePopover,
    updateSpaceLinks,
    updateUserProfile,
    updateTabMeta,
    closeTab,
    closeLeftTabs,
    closeRightTabs,
    closeOtherTabs,
    closeAllTabs,
    saveBossKeyConfig,
    triggerBossKey,
    updatePreferences,
    relaunchApp,
    openLogDir,
    refreshAuthStatus,
    checkForUpdates,
    downloadUpdate,
    installUpdate,
    init
  }
})
