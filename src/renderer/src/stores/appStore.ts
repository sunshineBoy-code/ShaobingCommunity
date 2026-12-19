import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type {
  AuthStatus,
  BossKeyConfig,
  BossKeyResult,
  NavSection,
  PureSkinId,
  ReaderTab,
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

export const useAppStore = defineStore('app', () => {
  const theme = ref<ThemeMode>((localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode) || 'dark')
  const skin = ref<PureSkinId>((localStorage.getItem(SKIN_STORAGE_KEY) as PureSkinId) || 'native')
  const alwaysOnTop = ref(false)
  const railCollapsed = ref(localStorage.getItem(RAIL_COLLAPSED_KEY) === '1')
  const settingsModalOpen = ref(false)
  const settingsModalTab = ref<'theme' | 'bosskey' | 'update'>('theme')
  const spacePopoverOpen = ref(false)
  const bossKey = ref<BossKeyConfig>({ enabled: true, accelerator: 'Alt+Q' })

  const activeSection = ref<NavSection>('board')
  const activeBoardId = ref<string>('all')
  const activeSortId = ref<string>('comment')
  const feedUrl = ref<string>(LINUXSB_HOME)
  const feedReloadCounter = ref(0)
  const lockFeedToRight = ref(true)

  const tabs = ref<ReaderTab[]>([])
  const activeTabKey = ref<string>('')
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

  const appVersion = ref('0.1.0')
  const updateState = ref<UpdateState>({
    status: 'idle',
    currentVersion: '0.1.0'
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
      // Switch to native light when currently on a dark-only skin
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

  function openSettingsModal(tab: 'theme' | 'bosskey' | 'update' = 'theme'): void {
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
    refreshAuthStatus,
    checkForUpdates,
    downloadUpdate,
    installUpdate,
    init
  }
})
