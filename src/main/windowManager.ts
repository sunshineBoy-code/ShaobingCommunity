import { app, BrowserWindow, nativeImage, screen, shell } from 'electron'
import { join } from 'path'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { is } from '@electron-toolkit/utils'
import { SESSION_PARTITION } from './linuxsbApi'

interface SavedBounds {
  x: number
  y: number
  width: number
  height: number
}

export class MainWindowManager {
  private mainWindow: BrowserWindow | null = null
  private stateFilePath: string
  private savedBounds: SavedBounds | null = null
  private saveTimer: NodeJS.Timeout | null = null

  constructor() {
    this.stateFilePath = join(app.getPath('userData'), 'shaobing-window-state.json')
    this.loadState()
  }

  private loadState(): void {
    try {
      if (existsSync(this.stateFilePath)) {
        const raw = JSON.parse(readFileSync(this.stateFilePath, 'utf-8'))
        const b = raw?.merged || raw
        if (
          b &&
          Number.isFinite(Number(b.x)) &&
          Number.isFinite(Number(b.y)) &&
          Number.isFinite(Number(b.width)) &&
          Number.isFinite(Number(b.height)) &&
          Number(b.width) >= 900 &&
          Number(b.height) >= 540
        ) {
          this.savedBounds = {
            x: Math.round(Number(b.x)),
            y: Math.round(Number(b.y)),
            width: Math.round(Number(b.width)),
            height: Math.round(Number(b.height))
          }
        }
      }
    } catch {
      this.savedBounds = null
    }
  }

  private scheduleSaveBounds(win: BrowserWindow): void {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      if (win.isDestroyed() || win.isMinimized() || win.isMaximized()) return
      this.savedBounds = win.getBounds()
      try {
        writeFileSync(this.stateFilePath, JSON.stringify(this.savedBounds, null, 2), 'utf-8')
      } catch {
        // ignore
      }
    }, 400)
  }

  private isBoundsVisibleOnAnyDisplay(bounds: SavedBounds): boolean {
    try {
      const displays = screen.getAllDisplays()
      return displays.some((d) => {
        const wa = d.workArea
        const overlapX = Math.min(bounds.x + bounds.width, wa.x + wa.width) - Math.max(bounds.x, wa.x)
        const overlapY = Math.min(bounds.y + bounds.height, wa.y + wa.height) - Math.max(bounds.y, wa.y)
        return overlapX >= 120 && overlapY >= 120
      })
    } catch {
      return false
    }
  }

  private getDefaultBounds(): SavedBounds {
    if (this.savedBounds && this.isBoundsVisibleOnAnyDisplay(this.savedBounds)) {
      return this.savedBounds
    }
    const area = screen.getPrimaryDisplay().workArea
    const width = Math.min(1380, Math.floor(area.width * 0.9))
    const height = Math.min(860, Math.floor(area.height * 0.88))
    return {
      x: area.x + Math.floor((area.width - width) / 2),
      y: area.y + Math.floor((area.height - height) / 2),
      width,
      height
    }
  }

  public resolveAppIcon() {
    const candidates = [
      join(process.resourcesPath, 'icon.png'),
      join(__dirname, '../../build/icon.png'),
      join(app.getAppPath(), 'build/icon.png')
    ]
    for (const p of candidates) {
      if (existsSync(p)) {
        const img = nativeImage.createFromPath(p)
        if (!img.isEmpty()) return img
      }
    }
    return undefined
  }

  public getWindow(): BrowserWindow | null {
    return this.mainWindow && !this.mainWindow.isDestroyed() ? this.mainWindow : null
  }

  public open(): BrowserWindow {
    const existing = this.getWindow()
    if (existing) {
      if (existing.isMinimized()) existing.restore()
      existing.show()
      existing.focus()
      return existing
    }

    const bounds = this.getDefaultBounds()
    const win = new BrowserWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      minWidth: 960,
      minHeight: 560,
      frame: false,
      show: false,
      backgroundColor: '#0f121a',
      title: '烧饼社区',
      icon: this.resolveAppIcon(),
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        partition: SESSION_PARTITION,
        sandbox: false,
        webviewTag: true,
        contextIsolation: true,
        nodeIntegration: false
      }
    })

    this.mainWindow = win

    win.on('ready-to-show', () => {
      win.show()
    })

    const onMoveOrResize = () => this.scheduleSaveBounds(win)
    win.on('moved', onMoveOrResize)
    win.on('resized', onMoveOrResize)

    win.on('closed', () => {
      if (this.saveTimer) {
        clearTimeout(this.saveTimer)
        this.saveTimer = null
      }
      this.mainWindow = null
    })

    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^(https?:|mailto:)/i.test(url)) {
        void shell.openExternal(url).catch(() => {})
      }
      return { action: 'deny' }
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      win.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
      win.loadFile(join(__dirname, '../renderer/index.html'))
    }

    return win
  }

  public applyStealthAppearance(
    opacity: number,
    disguiseEnabled: boolean,
    disguiseTitle: string
  ): void {
    const win = this.getWindow()
    if (!win) return
    const clampedOpacity = Math.min(1, Math.max(0.45, Number(opacity) || 1))
    try {
      win.setOpacity(clampedOpacity)
    } catch {
      // ignore if platform does not support setOpacity
    }
    const nextTitle = disguiseEnabled && disguiseTitle.trim() ? disguiseTitle.trim() : '烧饼社区'
    win.setTitle(nextTitle)
  }

  public sendToRenderer(channel: string, payload: unknown): void {
    const win = this.getWindow()
    if (win) {
      win.webContents.send(channel, payload)
    }
  }
}
