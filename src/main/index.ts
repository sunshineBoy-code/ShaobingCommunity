import { app, BrowserWindow, ipcMain, nativeTheme, shell } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { MainWindowManager } from './windowManager'
import { AppAutoUpdater } from './updater'
import { BossKeyManager } from './bossKey'
import { getAuthStatus, getShaobingSession, LINUXSB_ORIGIN } from './linuxsbApi'
import type { BossKeyConfig, ThemeMode } from '../shared/types'

let windowManager: MainWindowManager
let updater: AppAutoUpdater
let bossKey: BossKeyManager

function registerIpcHandlers(): void {
  ipcMain.handle('shaobing:win-minimize', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize()
  })

  ipcMain.handle('shaobing:win-toggle-maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false
    if (win.isMaximized()) {
      win.unmaximize()
      return false
    }
    win.maximize()
    return true
  })

  ipcMain.handle('shaobing:win-close', (event) => {
    BrowserWindow.fromWebContents(event.sender)?.close()
  })

  ipcMain.handle('shaobing:win-set-aot', (event, flag: boolean) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) return false
    win.setAlwaysOnTop(flag)
    return win.isAlwaysOnTop()
  })

  ipcMain.handle('shaobing:win-get-aot', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    return win ? win.isAlwaysOnTop() : false
  })

  ipcMain.handle('shaobing:set-native-theme', (_event, mode: ThemeMode) => {
    nativeTheme.themeSource = mode
  })

  ipcMain.handle('shaobing:open-external', (_event, url: string) => {
    return shell.openExternal(url)
  })

  ipcMain.handle('shaobing:get-auth-status', () => {
    return getAuthStatus()
  })

  ipcMain.handle('shaobing:clear-session', async () => {
    const ses = getShaobingSession()
    await ses.clearStorageData()
  })

  ipcMain.handle('shaobing:get-app-version', () => {
    return app.getVersion()
  })

  ipcMain.handle('shaobing:check-for-updates', () => {
    return updater.checkForUpdates(false)
  })

  ipcMain.handle('shaobing:download-update', () => {
    return updater.downloadUpdate()
  })

  ipcMain.handle('shaobing:install-update', () => {
    updater.installUpdate()
  })

  ipcMain.handle('shaobing:get-boss-key', () => {
    return bossKey.getConfig()
  })

  ipcMain.handle('shaobing:set-boss-key', (_event, config: BossKeyConfig) => {
    return bossKey.updateConfig(config)
  })

  ipcMain.handle('shaobing:trigger-boss-key', () => {
    bossKey.toggleVisibility()
  })
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('sb.linux.shaobing.desktop')
  nativeTheme.themeSource = 'dark'

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Keep webview links inside our app instead of opening external popup windows
  app.on('web-contents-created', (_, contents) => {
    if (contents.getType() === 'webview') {
      contents.setWindowOpenHandler(({ url }) => {
        if (
          url.startsWith(LINUXSB_ORIGIN) ||
          url.includes('github.com/login') ||
          url.includes('accounts.google.com')
        ) {
          windowManager.sendToRenderer('shaobing:open-url', {
            title: '烧饼社区',
            url
          })
          return { action: 'deny' }
        }
        shell.openExternal(url)
        return { action: 'deny' }
      })
    }
  })

  windowManager = new MainWindowManager()
  updater = new AppAutoUpdater(windowManager)
  bossKey = new BossKeyManager(windowManager, () => {
    windowManager.sendToRenderer('shaobing:open-settings', 'update')
    void updater.checkForUpdates(false)
  })
  registerIpcHandlers()
  windowManager.open()
  bossKey.init()
  updater.scheduleStartupCheck()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      windowManager.open()
    }
  })
})

app.on('will-quit', () => {
  bossKey?.dispose()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
