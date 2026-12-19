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

  constructor() {
    this.stateFilePath = join(app.getPath('userData'), 'shaobing-window-state.json')
    this.loadState()
  }

  private loadState(): void {
    try {
      if (existsSync(this.stateFilePath)) {
        const raw = JSON.parse(readFileSync(this.stateFilePath, 'utf-8'))
        const b = raw?.merged || raw
        if (b && typeof b.width === 'number' && b.width >= 900 && b.height >= 540) {
          this.savedBounds = {
            x: Number(b.x),
            y: Number(b.y),
            width: Number(b.width),
            height: Number(b.height)
          }
        }
      }
    } catch {
      this.savedBounds = null
    }
  }

  private saveBounds(win: BrowserWindow): void {
    if (win.isDestroyed() || win.isMinimized() || win.isMaximized()) return
    this.savedBounds = win.getBounds()
    try {
      writeFileSync(this.stateFilePath, JSON.stringify(this.savedBounds, null, 2), 'utf-8')
    } catch {
      // ignore
    }
  }

  private getDefaultBounds(): SavedBounds {
    if (this.savedBounds) return this.savedBounds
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

  private resolveAppIcon() {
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

    const onMoveOrResize = () => this.saveBounds(win)
    win.on('moved', onMoveOrResize)
    win.on('resized', onMoveOrResize)

    win.on('closed', () => {
      this.mainWindow = null
    })

    win.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url)
      return { action: 'deny' }
    })

    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      win.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
      win.loadFile(join(__dirname, '../renderer/index.html'))
    }

    return win
  }

  public sendToRenderer(channel: string, payload: unknown): void {
    const win = this.getWindow()
    if (win) {
      win.webContents.send(channel, payload)
    }
  }
}
