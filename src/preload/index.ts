import { contextBridge, ipcRenderer } from 'electron'
import type { BossKeyConfig, ShaobingBridge, ThemeMode, UpdateState } from '../shared/types'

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
  onOpenUrl: (handler) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: { title: string; url: string }
    ) => handler(payload)
    ipcRenderer.on('shaobing:open-url', listener)
    return () => ipcRenderer.removeListener('shaobing:open-url', listener)
  },
  onOpenSettings: (handler) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      tab: 'theme' | 'bosskey' | 'update'
    ) => handler(tab)
    ipcRenderer.on('shaobing:open-settings', listener)
    return () => ipcRenderer.removeListener('shaobing:open-settings', listener)
  },
  onUpdateState: (handler: (state: UpdateState) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: UpdateState) => handler(state)
    ipcRenderer.on('shaobing:update-state', listener)
    return () => ipcRenderer.removeListener('shaobing:update-state', listener)
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('shaobing', api)
} else {
  // @ts-expect-error fallback when contextIsolation disabled
  window.shaobing = api
}
