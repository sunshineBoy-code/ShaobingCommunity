import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppPreferences,
  BossKeyConfig,
  DownloadToastItem,
  RadarConfig,
  RadarHit,
  SettingsTabId,
  ShaobingBridge,
  ThemeMode,
  UpdateState
} from '../shared/types'

const api: ShaobingBridge = {
  windowMinimize: () => ipcRenderer.invoke('shaobing:win-minimize'),
  windowToggleMaximize: () => ipcRenderer.invoke('shaobing:win-toggle-maximize'),
  windowClose: () => ipcRenderer.invoke('shaobing:win-close'),
  windowSetAlwaysOnTop: (flag: boolean) => ipcRenderer.invoke('shaobing:win-set-aot', flag),
  windowGetAlwaysOnTop: () => ipcRenderer.invoke('shaobing:win-get-aot'),
  setNativeTheme: (mode: ThemeMode) => ipcRenderer.invoke('shaobing:set-native-theme', mode),
  openExternal: (url: string) => ipcRenderer.invoke('shaobing:open-external', url),
  getAuthStatus: () => ipcRenderer.invoke('shaobing:get-auth-status'),
  clearSession: () => ipcRenderer.invoke('shaobing:clear-session'),
  getAppVersion: () => ipcRenderer.invoke('shaobing:get-app-version'),
  checkForUpdates: () => ipcRenderer.invoke('shaobing:check-for-updates'),
  downloadUpdate: () => ipcRenderer.invoke('shaobing:download-update'),
  installUpdate: () => ipcRenderer.invoke('shaobing:install-update'),
  getBossKeyConfig: () => ipcRenderer.invoke('shaobing:get-boss-key'),
  setBossKeyConfig: (config: BossKeyConfig) => ipcRenderer.invoke('shaobing:set-boss-key', config),
  triggerBossKey: () => ipcRenderer.invoke('shaobing:trigger-boss-key'),
  getPreferences: () => ipcRenderer.invoke('shaobing:get-preferences'),
  setPreferences: (patch: Partial<AppPreferences>) =>
    ipcRenderer.invoke('shaobing:set-preferences', patch),
  getRadarConfig: () => ipcRenderer.invoke('shaobing:get-radar-config'),
  setRadarConfig: (config: RadarConfig) => ipcRenderer.invoke('shaobing:set-radar-config', config),
  getRadarHits: () => ipcRenderer.invoke('shaobing:get-radar-hits'),
  clearRadarHits: () => ipcRenderer.invoke('shaobing:clear-radar-hits'),
  scanRadarNow: () => ipcRenderer.invoke('shaobing:scan-radar-now'),
  openDownloadedFile: (filePath: string) =>
    ipcRenderer.invoke('shaobing:open-downloaded-file', filePath),
  showItemInFolder: (filePath: string) =>
    ipcRenderer.invoke('shaobing:show-item-in-folder', filePath),
  relaunchApp: () => ipcRenderer.invoke('shaobing:relaunch-app'),
  openLogDir: () => ipcRenderer.invoke('shaobing:open-log-dir'),
  onOpenUrl: (handler) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: { title: string; url: string }
    ) => handler(payload)
    ipcRenderer.on('shaobing:open-url', listener)
    return () => ipcRenderer.removeListener('shaobing:open-url', listener)
  },
  onOpenSettings: (handler) => {
    const listener = (_event: Electron.IpcRendererEvent, tab: SettingsTabId) => handler(tab)
    ipcRenderer.on('shaobing:open-settings', listener)
    return () => ipcRenderer.removeListener('shaobing:open-settings', listener)
  },
  onOpenNotifications: (handler) => {
    const listener = () => handler()
    ipcRenderer.on('shaobing:open-notifications', listener)
    return () => ipcRenderer.removeListener('shaobing:open-notifications', listener)
  },
  onTriggerSearch: (handler) => {
    const listener = (_event: Electron.IpcRendererEvent, query: string) => handler(query)
    ipcRenderer.on('shaobing:trigger-search', listener)
    return () => ipcRenderer.removeListener('shaobing:trigger-search', listener)
  },
  onUpdateState: (handler: (state: UpdateState) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: UpdateState) => handler(state)
    ipcRenderer.on('shaobing:update-state', listener)
    return () => ipcRenderer.removeListener('shaobing:update-state', listener)
  },
  onRadarHits: (handler: (hits: RadarHit[]) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, hits: RadarHit[]) => handler(hits)
    ipcRenderer.on('shaobing:radar-hits', listener)
    return () => ipcRenderer.removeListener('shaobing:radar-hits', listener)
  },
  onDownloadUpdate: (handler: (item: DownloadToastItem) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, item: DownloadToastItem) => handler(item)
    ipcRenderer.on('shaobing:download-update', listener)
    return () => ipcRenderer.removeListener('shaobing:download-update', listener)
  },
  onShortcut: (handler: (action: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, action: string) => handler(action)
    ipcRenderer.on('shaobing:shortcut', listener)
    return () => ipcRenderer.removeListener('shaobing:shortcut', listener)
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('shaobing', api)
} else {
  // @ts-expect-error fallback when contextIsolation disabled
  window.shaobing = api
}
