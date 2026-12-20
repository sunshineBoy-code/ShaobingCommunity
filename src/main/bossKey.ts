import { app, globalShortcut, Menu, nativeImage, Tray } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { BossKeyConfig, BossKeyResult } from '../shared/types'
import type { MainWindowManager } from './windowManager'

const DEFAULT_CONFIG: BossKeyConfig = {
  enabled: true,
  accelerator: 'Alt+Q'
}

export class BossKeyManager {
  private windowManager: MainWindowManager
  private configPath: string
  private config: BossKeyConfig = { ...DEFAULT_CONFIG }
  private registeredAccelerator = ''
  private tray: Tray | null = null
  private hiddenByBossKey = false
  private disguiseEnabled = false
  private disguiseTitle = '文档阅读器'
  private onCheckUpdates?: () => void

  constructor(windowManager: MainWindowManager, onCheckUpdates?: () => void) {
    this.windowManager = windowManager
    this.onCheckUpdates = onCheckUpdates
    this.configPath = join(app.getPath('userData'), 'shaobing-bosskey.json')
    this.loadConfig()
  }

  private loadConfig(): void {
    try {
      if (existsSync(this.configPath)) {
        const parsed = JSON.parse(readFileSync(this.configPath, 'utf-8')) as Partial<BossKeyConfig>
        this.config = {
          enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_CONFIG.enabled,
          accelerator:
            typeof parsed.accelerator === 'string' && parsed.accelerator.trim()
              ? parsed.accelerator.trim()
              : DEFAULT_CONFIG.accelerator
        }
      }
    } catch {
      this.config = { ...DEFAULT_CONFIG }
    }
  }

  private saveConfig(): void {
    try {
      writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf-8')
    } catch {
      // ignore
    }
  }

  private resolveTrayIcon() {
    const candidates = [
      join(process.resourcesPath, 'icon.png'),
      join(__dirname, '../../build/icon.png'),
      join(app.getAppPath(), 'build/icon.png')
    ]
    for (const p of candidates) {
      if (existsSync(p)) {
        const img = nativeImage.createFromPath(p)
        if (!img.isEmpty()) return img.resize({ width: 16, height: 16 })
      }
    }
    return nativeImage.createEmpty()
  }

  private getDisplayName(): string {
    return this.disguiseEnabled && this.disguiseTitle ? this.disguiseTitle : '烧饼社区'
  }

  public setDisguise(enabled: boolean, title: string): void {
    this.disguiseEnabled = Boolean(enabled)
    this.disguiseTitle = (title || '').trim() || '文档阅读器'
    if (this.tray && !this.tray.isDestroyed()) {
      this.tray.setToolTip(this.getDisplayName())
      this.updateTrayMenu()
    }
  }

  private ensureTray(): void {
    if (this.tray && !this.tray.isDestroyed()) return
    try {
      this.tray = new Tray(this.resolveTrayIcon())
      this.tray.setToolTip(this.getDisplayName())
      this.tray.on('click', () => {
        this.toggleVisibility()
      })
      this.updateTrayMenu()
    } catch {
      this.tray = null
    }
  }

  private updateTrayMenu(): void {
    if (!this.tray || this.tray.isDestroyed()) return
    const keyLabel = this.config.enabled ? ` (${this.config.accelerator})` : ''
    const appName = this.getDisplayName()
    const menu = Menu.buildFromTemplate([
      {
        label: this.hiddenByBossKey ? `显示${appName}${keyLabel}` : `隐藏窗口${keyLabel}`,
        click: () => this.toggleVisibility()
      },
      {
        label: `检查更新 (v${app.getVersion()})`,
        click: () => {
          this.showWindow()
          this.onCheckUpdates?.()
        }
      },
      { type: 'separator' },
      {
        label: `退出${appName}`,
        click: () => app.quit()
      }
    ])
    this.tray.setContextMenu(menu)
  }

  public showWindow(): void {
    const win = this.windowManager.getWindow()
    if (!win) {
      this.windowManager.open()
    } else {
      win.setSkipTaskbar(false)
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
      win.webContents.setAudioMuted(false)
    }
    this.hiddenByBossKey = false
    this.updateTrayMenu()
  }

  public init(): void {
    this.ensureTray()
    this.applyShortcut()
  }

  public getConfig(): BossKeyConfig {
    return { ...this.config }
  }

  public hideToTray(muteAudio = false): void {
    const win = this.windowManager.getWindow()
    if (!win) return
    if (muteAudio) {
      win.webContents.setAudioMuted(true)
    }
    win.setSkipTaskbar(true)
    win.hide()
    this.hiddenByBossKey = true
    this.updateTrayMenu()
  }

  public toggleVisibility(): void {
    const win = this.windowManager.getWindow()
    if (!win) {
      this.windowManager.open()
      this.hiddenByBossKey = false
      this.updateTrayMenu()
      return
    }

    if (win.isVisible() && !win.isMinimized()) {
      this.hideToTray(true)
    } else {
      this.showWindow()
    }
  }

  private unregisterCurrent(): void {
    if (this.registeredAccelerator) {
      try {
        globalShortcut.unregister(this.registeredAccelerator)
      } catch {
        // ignore
      }
      this.registeredAccelerator = ''
    }
  }

  private applyShortcut(): BossKeyResult {
    this.unregisterCurrent()

    if (!this.config.enabled || !this.config.accelerator) {
      this.updateTrayMenu()
      return { ok: true, config: this.getConfig() }
    }

    try {
      const ok = globalShortcut.register(this.config.accelerator, () => {
        this.toggleVisibility()
      })
      if (!ok) {
        this.updateTrayMenu()
        return {
          ok: false,
          config: this.getConfig(),
          error: `快捷键 ${this.config.accelerator} 注册失败，可能已被系统或其他软件占用`
        }
      }
      this.registeredAccelerator = this.config.accelerator
      this.updateTrayMenu()
      return { ok: true, config: this.getConfig() }
    } catch (err) {
      return {
        ok: false,
        config: this.getConfig(),
        error: err instanceof Error ? err.message : '无效的快捷键格式'
      }
    }
  }

  public updateConfig(next: BossKeyConfig): BossKeyResult {
    const prev = { ...this.config }
    this.config = {
      enabled: Boolean(next.enabled),
      accelerator: (next.accelerator || '').trim()
    }

    const res = this.applyShortcut()
    if (!res.ok) {
      // Roll back to previous working shortcut if new one conflicts
      this.config = prev
      this.applyShortcut()
      return {
        ok: false,
        config: this.getConfig(),
        error: res.error
      }
    }

    this.saveConfig()
    return res
  }

  public dispose(): void {
    this.unregisterCurrent()
    if (this.tray && !this.tray.isDestroyed()) {
      this.tray.destroy()
      this.tray = null
    }
  }
}
