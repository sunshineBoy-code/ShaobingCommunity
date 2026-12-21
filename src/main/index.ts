import {
  app,
  BrowserWindow,
  clipboard,
  ipcMain,
  Menu,
  nativeTheme,
  Notification,
  powerMonitor,
  shell
} from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { MainWindowManager } from './windowManager'
import { AppAutoUpdater } from './updater'
import { BossKeyManager } from './bossKey'
import { TopicRadarManager } from './radar'
import {
  getCrashLogDir,
  loadRuntimeConfig,
  saveRuntimeConfig,
  toPublicPreferences,
  writeCrashLog
} from './crashGuard'
import { getAuthStatus, getShaobingSession, LINUXSB_ORIGIN } from './linuxsbApi'
import type {
  AppPreferences,
  BossKeyConfig,
  DownloadToastItem,
  RadarConfig,
  ThemeMode
} from '../shared/types'

let windowManager: MainWindowManager
let updater: AppAutoUpdater
let bossKey: BossKeyManager
let radar: TopicRadarManager
let isQuitting = false
let lastUnreadCount: number | null = null
let downloadListenerBound = false

// Apply hardware acceleration compatibility mode BEFORE app.whenReady()
const initialRuntime = loadRuntimeConfig()
if (initialRuntime.disableHardwareAcceleration) {
  app.disableHardwareAcceleration()
}

// Global process-level crash guards
process.on('uncaughtException', (err) => {
  writeCrashLog('uncaughtException', err)
})
process.on('unhandledRejection', (reason) => {
  writeCrashLog('unhandledRejection', reason)
})

function safeOpenExternal(url: string): Promise<void> {
  if (!/^(https?:|mailto:)/i.test(url)) {
    return Promise.resolve()
  }
  return shell.openExternal(url).catch((err) => {
    writeCrashLog('openExternal', err)
  })
}

function applyStealthFromConfig(): void {
  const cfg = loadRuntimeConfig()
  windowManager?.applyStealthAppearance(
    cfg.windowOpacity,
    cfg.disguiseEnabled,
    cfg.disguiseTitle
  )
  bossKey?.setDisguise(cfg.disguiseEnabled, cfg.disguiseTitle)
}

function attachDownloadManager(): void {
  if (downloadListenerBound) return
  downloadListenerBound = true

  const ses = getShaobingSession()
  ses.on('will-download', (_event, item) => {
    const id = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    let lastEmit = 0

    const emitItem = (state: DownloadToastItem['state']) => {
      const payload: DownloadToastItem = {
        id,
        filename: item.getFilename() || '未命名文件',
        savePath: item.getSavePath() || '',
        receivedBytes: item.getReceivedBytes(),
        totalBytes: item.getTotalBytes(),
        state
      }
      windowManager?.sendToRenderer('shaobing:download-update', payload)
    }

    emitItem('progressing')

    item.on('updated', (_ev, state) => {
      const now = Date.now()
      if (now - lastEmit < 150) return
      lastEmit = now
      emitItem(state === 'interrupted' ? 'interrupted' : 'progressing')
    })

    item.once('done', (_ev, state) => {
      emitItem(
        state === 'completed'
          ? 'completed'
          : state === 'cancelled'
            ? 'cancelled'
            : 'interrupted'
      )
    })
  })
}

function maybeNotifyNewUnread(unreadCount?: number): void {
  const count = Number(unreadCount || 0)
  if (lastUnreadCount === null) {
    lastUnreadCount = count
    return
  }
  const prev = lastUnreadCount
  lastUnreadCount = count

  if (count <= prev) return
  const cfg = loadRuntimeConfig()
  if (!cfg.desktopNotifications) return
  if (!Notification.isSupported()) return

  try {
    const diff = count - prev
    const appLabel = cfg.disguiseEnabled && cfg.disguiseTitle ? cfg.disguiseTitle : '烧饼社区'
    const n = new Notification({
      title: `${appLabel} · 新消息提醒`,
      body: diff > 1 ? `新增 ${diff} 条提醒，当前共 ${count} 条未读通知，点击查看` : `你有 ${count} 条未读通知，点击查看`,
      icon: windowManager.resolveAppIcon()
    })
    n.on('click', () => {
      bossKey?.showWindow()
      windowManager.sendToRenderer('shaobing:open-notifications', null)
    })
    n.show()
  } catch (err) {
    writeCrashLog('notification', err)
  }
}

function attachWebviewContextMenu(contents: Electron.WebContents): void {
  contents.on('context-menu', (_event, params) => {
    const template: Electron.MenuItemConstructorOptions[] = []

    if (params.linkURL) {
      template.push(
        {
          label: '在右侧新标签打开',
          click: () => {
            windowManager.sendToRenderer('shaobing:open-url', {
              title: params.linkText?.trim().slice(0, 48) || '烧饼社区',
              url: params.linkURL
            })
          }
        },
        {
          label: '复制链接地址',
          click: () => clipboard.writeText(params.linkURL)
        },
        {
          label: '在默认浏览器打开',
          click: () => void safeOpenExternal(params.linkURL)
        },
        { type: 'separator' }
      )
    }

    if (params.mediaType === 'image' && params.srcURL) {
      template.push(
        {
          label: '复制图片',
          click: () => contents.copyImageAt(params.x, params.y)
        },
        {
          label: '复制图片地址',
          click: () => clipboard.writeText(params.srcURL)
        },
        {
          label: '图片另存为...',
          click: () => contents.downloadURL(params.srcURL)
        },
        { type: 'separator' }
      )
    }

    const selected = (params.selectionText || '').trim()
    if (selected) {
      template.push({
        label: '复制',
        role: 'copy',
        click: () => contents.copy()
      })
      if (selected.length >= 2 && selected.length <= 60) {
        template.push({
          label: `站内搜索「${selected.slice(0, 14)}${selected.length > 14 ? '…' : ''}」`,
          click: () => windowManager.sendToRenderer('shaobing:trigger-search', selected)
        })
      }
    }

    if (params.isEditable) {
      if (template.length > 0) template.push({ type: 'separator' })
      template.push(
        { label: '剪切', enabled: params.editFlags.canCut, click: () => contents.cut() },
        { label: '复制', enabled: params.editFlags.canCopy, click: () => contents.copy() },
        { label: '粘贴', enabled: params.editFlags.canPaste, click: () => contents.paste() },
        { label: '全选', enabled: params.editFlags.canSelectAll, click: () => contents.selectAll() }
      )
    }

    if (template.length > 0 && template[template.length - 1].type !== 'separator') {
      template.push({ type: 'separator' })
    }

    template.push(
      {
        label: '返回上一页',
        enabled: contents.navigationHistory.canGoBack(),
        click: () => contents.navigationHistory.goBack()
      },
      {
        label: '刷新当前页面',
        click: () => contents.reload()
      }
    )

    const menu = Menu.buildFromTemplate(template)
    const hostWin = windowManager.getWindow()
    if (hostWin) {
      menu.popup({ window: hostWin })
    } else {
      menu.popup()
    }
  })
}

// Enforce single instance
const gotSingleLock = app.requestSingleInstanceLock()
if (!gotSingleLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (bossKey) {
      bossKey.showWindow()
    } else if (windowManager) {
      windowManager.open()
    }
  })
}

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
    const cfg = loadRuntimeConfig()
    if (cfg.closeToTray && bossKey) {
      bossKey.hideToTray(false)
      return
    }
    isQuitting = true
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
    return safeOpenExternal(url)
  })

  ipcMain.handle('shaobing:get-auth-status', async () => {
    const status = await getAuthStatus()
    if (status.loggedIn) {
      maybeNotifyNewUnread(status.unreadCount)
    } else {
      lastUnreadCount = null
    }
    return status
  })

  ipcMain.handle('shaobing:clear-session', async () => {
    const ses = getShaobingSession()
    await ses.clearStorageData()
    lastUnreadCount = null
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
    isQuitting = true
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

  ipcMain.handle('shaobing:get-preferences', () => {
    const cfg = loadRuntimeConfig()
    if (app.isPackaged) {
      try {
        cfg.openAtLogin = app.getLoginItemSettings().openAtLogin
      } catch {
        // ignore
      }
    }
    return toPublicPreferences(cfg)
  })

  ipcMain.handle('shaobing:set-preferences', (_event, patch: Partial<AppPreferences>) => {
    const nextPatch: Partial<AppPreferences> & { gpuCrashCount?: number } = { ...patch }
    if (typeof patch.disableHardwareAcceleration === 'boolean') {
      nextPatch.gpuCrashCount = 0
    }
    if (typeof patch.openAtLogin === 'boolean' && app.isPackaged) {
      try {
        app.setLoginItemSettings({ openAtLogin: patch.openAtLogin })
      } catch (err) {
        writeCrashLog('openAtLogin', err)
      }
    }
    const updated = saveRuntimeConfig(nextPatch)
    applyStealthFromConfig()
    return toPublicPreferences(updated)
  })

  ipcMain.handle('shaobing:get-radar-config', () => {
    return radar.getConfig()
  })

  ipcMain.handle('shaobing:set-radar-config', (_event, config: RadarConfig) => {
    return radar.updateConfig(config)
  })

  ipcMain.handle('shaobing:get-radar-hits', () => {
    return radar.getHits()
  })

  ipcMain.handle('shaobing:clear-radar-hits', () => {
    radar.clearHits()
  })

  ipcMain.handle('shaobing:scan-radar-now', () => {
    return radar.scanNow()
  })

  ipcMain.handle('shaobing:open-downloaded-file', async (_event, filePath: string) => {
    if (!filePath) return
    try {
      await shell.openPath(filePath)
    } catch (err) {
      writeCrashLog('openDownloadedFile', err)
    }
  })

  ipcMain.handle('shaobing:show-item-in-folder', (_event, filePath: string) => {
    if (!filePath) return
    try {
      shell.showItemInFolder(filePath)
    } catch (err) {
      writeCrashLog('showItemInFolder', err)
    }
  })

  ipcMain.handle('shaobing:relaunch-app', () => {
    isQuitting = true
    app.relaunch()
    app.exit(0)
  })

  ipcMain.handle('shaobing:open-log-dir', () => {
    return shell.openPath(getCrashLogDir())
  })
}

if (gotSingleLock) {
  app.whenReady().then(() => {
    electronApp.setAppUserModelId('sb.linux.shaobing.desktop')
    nativeTheme.themeSource = 'dark'

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
      window.on('close', (e) => {
        if (!isQuitting && loadRuntimeConfig().closeToTray && bossKey) {
          e.preventDefault()
          bossKey.hideToTray(false)
        }
      })
    })

    app.on('render-process-gone', (_event, webContents, details) => {
      writeCrashLog('render-process-gone', details)
      if (!webContents.isDestroyed() && details.reason !== 'clean-exit') {
        try {
          webContents.reload()
        } catch {
          // ignore
        }
      }
    })

    app.on('child-process-gone', (_event, details) => {
      if (details.reason === 'clean-exit') return
      writeCrashLog('child-process-gone', details)
      if (details.type === 'GPU') {
        const cfg = loadRuntimeConfig()
        const nextCount = cfg.gpuCrashCount + 1
        saveRuntimeConfig({
          gpuCrashCount: nextCount,
          disableHardwareAcceleration: cfg.disableHardwareAcceleration || nextCount >= 2
        })
      }
    })

    app.on('web-contents-created', (_, contents) => {
      if (contents.getType() === 'webview') {
        attachWebviewContextMenu(contents)
        contents.on('before-input-event', (event, input) => {
          if (input.type !== 'keyDown') return
          const mod = input.control || input.meta
          if (!mod || input.alt) return
          const key = (input.key || '').toLowerCase()
          let action = ''
          if (key === 'f' && !input.shift) action = 'find-in-page'
          else if (key === 'k' && !input.shift) action = 'focus-search'
          else if (key === 'w' && !input.shift) action = 'close-tab'
          else if (key === 't' && input.shift) action = 'reopen-tab'
          else if (key === 'h' && !input.shift) action = 'toggle-history'
          else if (key === 'tab') action = input.shift ? 'prev-tab' : 'next-tab'
          else if (!input.shift && /^[1-9]$/.test(key)) action = `tab-index-${key}`
          if (action) {
            event.preventDefault()
            windowManager?.sendToRenderer('shaobing:shortcut', action)
          }
        })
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
          void safeOpenExternal(url)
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
    radar = new TopicRadarManager(windowManager, () => {
      bossKey?.showWindow()
    })
    registerIpcHandlers()
    attachDownloadManager()
    windowManager.open()
    bossKey.init()
    applyStealthFromConfig()
    radar.init()
    updater.scheduleStartupCheck()

    powerMonitor.on('suspend', () => {
      radar?.pause()
    })
    powerMonitor.on('resume', () => {
      radar?.resume()
    })

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        windowManager.open()
      }
    })
  })

  app.on('before-quit', () => {
    isQuitting = true
  })

  app.on('will-quit', () => {
    radar?.dispose()
    bossKey?.dispose()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
}
