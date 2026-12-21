export type ThemeMode = 'dark' | 'light'

export type PureSkinId =
  | 'native'
  | 'apple'
  | 'paper'
  | 'brutal'
  | 'morandi'
  | 'linear'
  | 'vscode'

export type NavSection =
  | 'board'
  | 'leaderboard'
  | 'notifications'
  | 'messages'
  | 'favorites'
  | 'promos'
  | 'history'
  | 'space'
  | 'profile'
  | 'login'

export interface SpaceLinkItem {
  label: string
  url: string
}

export interface UserAssetMetric {
  label: string
  value: string
  url?: string
}

export interface ReadingHistoryItem {
  url: string
  title: string
  visitedAt: number
}

export interface ReaderTab {
  key: string
  title: string
  url: string
  isLogin?: boolean
  isPromos?: boolean
  pinned?: boolean
  sleeping?: boolean
  lastActiveAt?: number
}

export interface AuthStatus {
  loggedIn: boolean
  userId?: number
  username?: string
  avatar?: string
  profileUrl?: string
  notificationsUrl?: string
  unreadCount?: number
  cookieCount: number
}

export type UpdateStatusType =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'
  | 'dev-mode'

export interface UpdateState {
  status: UpdateStatusType
  currentVersion: string
  latestVersion?: string
  releaseNotes?: string
  percent?: number
  bytesPerSecond?: number
  message?: string
}

export interface BossKeyConfig {
  enabled: boolean
  accelerator: string
}

export interface BossKeyResult {
  ok: boolean
  config: BossKeyConfig
  error?: string
}

export interface RadarConfig {
  enabled: boolean
  intervalMinutes: number
  keywords: string[]
  excludeKeywords?: string[]
}

export interface RadarHit {
  id: string
  topicUrl: string
  title: string
  keyword: string
  matchedAt: number
}

export interface DownloadToastItem {
  id: string
  filename: string
  savePath: string
  receivedBytes: number
  totalBytes: number
  state: 'progressing' | 'completed' | 'cancelled' | 'interrupted'
}

export interface AppPreferences {
  disableHardwareAcceleration: boolean
  closeToTray: boolean
  desktopNotifications: boolean
  openAtLogin: boolean
  windowOpacity: number
  disguiseEnabled: boolean
  disguiseTitle: string
  tabSleepEnabled: boolean
  tabSleepMinutes: number
}

export type SettingsTabId = 'theme' | 'general' | 'radar' | 'bosskey' | 'update'

export interface ShaobingBridge {
  windowMinimize: () => Promise<void>
  windowToggleMaximize: () => Promise<boolean>
  windowClose: () => Promise<void>
  windowSetAlwaysOnTop: (flag: boolean) => Promise<boolean>
  windowGetAlwaysOnTop: () => Promise<boolean>
  setNativeTheme: (mode: ThemeMode) => Promise<void>
  openExternal: (url: string) => Promise<void>
  getAuthStatus: () => Promise<AuthStatus>
  clearSession: () => Promise<void>
  getAppVersion: () => Promise<string>
  checkForUpdates: () => Promise<UpdateState>
  downloadUpdate: () => Promise<void>
  installUpdate: () => Promise<void>
  getBossKeyConfig: () => Promise<BossKeyConfig>
  setBossKeyConfig: (config: BossKeyConfig) => Promise<BossKeyResult>
  triggerBossKey: () => Promise<void>
  getPreferences: () => Promise<AppPreferences>
  setPreferences: (patch: Partial<AppPreferences>) => Promise<AppPreferences>
  getRadarConfig: () => Promise<RadarConfig>
  setRadarConfig: (config: RadarConfig) => Promise<RadarConfig>
  getRadarHits: () => Promise<RadarHit[]>
  clearRadarHits: () => Promise<void>
  scanRadarNow: () => Promise<RadarHit[]>
  openDownloadedFile: (filePath: string) => Promise<void>
  showItemInFolder: (filePath: string) => Promise<void>
  relaunchApp: () => Promise<void>
  openLogDir: () => Promise<string>
  onOpenUrl: (handler: (payload: { title: string; url: string }) => void) => () => void
  onOpenSettings: (handler: (tab: SettingsTabId) => void) => () => void
  onOpenNotifications: (handler: () => void) => () => void
  onTriggerSearch: (handler: (query: string) => void) => () => void
  onUpdateState: (handler: (state: UpdateState) => void) => () => void
  onRadarHits: (handler: (hits: RadarHit[]) => void) => () => void
  onDownloadUpdate: (handler: (item: DownloadToastItem) => void) => () => void
  onShortcut: (handler: (action: string) => void) => () => void
}
