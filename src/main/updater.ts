import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdateState } from '../shared/types'
import type { MainWindowManager } from './windowManager'

export class AppAutoUpdater {
  private windowManager: MainWindowManager
  private state: UpdateState

  constructor(windowManager: MainWindowManager) {
    this.windowManager = windowManager
    this.state = {
      status: 'idle',
      currentVersion: app.getVersion()
    }

    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true

    this.bindEvents()
  }

  private emit(next: Partial<UpdateState>): void {
    this.state = {
      ...this.state,
      currentVersion: app.getVersion(),
      ...next
    }
    this.windowManager.sendToRenderer('shaobing:update-state', this.state)
  }

  private formatFriendlyError(err: unknown): string {
    const raw = err instanceof Error ? err.message : String(err || '')
    if (/latest\.yml/i.test(raw) && /404/.test(raw)) {
      return '远程仓库的最新 Release 中缺少 latest.yml 清单文件，请上传完整打包产物（.exe、.blockmap、latest.yml）'
    }
    if (/404/.test(raw)) {
      return '未找到可用发布版本（404），请确认 GitHub 仓库为公开状态且已发布正式 Release'
    }
    if (/ENOTFOUND|ETIMEDOUT|ECONNRESET|ERR_CONNECTION|network/i.test(raw)) {
      return '连接 GitHub 更新服务器超时，请检查网络连接或代理设置后重试'
    }
    const firstLine = raw.split(/\r?\n/)[0] || '检查更新失败'
    return firstLine.length > 140 ? `${firstLine.slice(0, 140)}...` : firstLine
  }

  private bindEvents(): void {
    autoUpdater.on('checking-for-update', () => {
      this.emit({ status: 'checking', message: '正在检查新版本...' })
    })

    autoUpdater.on('update-available', (info) => {
      const notes =
        typeof info.releaseNotes === 'string'
          ? info.releaseNotes
          : Array.isArray(info.releaseNotes)
            ? info.releaseNotes.map((n) => n.note).filter(Boolean).join('\n')
            : ''
      this.emit({
        status: 'available',
        latestVersion: info.version,
        releaseNotes: notes,
        message: `发现新版本 v${info.version}`
      })
    })

    autoUpdater.on('update-not-available', (info) => {
      this.emit({
        status: 'not-available',
        latestVersion: info?.version || app.getVersion(),
        message: '当前已是最新版本'
      })
    })

    autoUpdater.on('download-progress', (progress) => {
      this.emit({
        status: 'downloading',
        percent: Math.round(progress.percent),
        bytesPerSecond: progress.bytesPerSecond,
        message: `正在下载更新 ${Math.round(progress.percent)}%`
      })
    })

    autoUpdater.on('update-downloaded', (info) => {
      this.emit({
        status: 'downloaded',
        latestVersion: info.version,
        percent: 100,
        message: `v${info.version} 下载完成，重启即可安装`
      })
    })

    autoUpdater.on('error', (err) => {
      this.emit({
        status: 'error',
        message: this.formatFriendlyError(err)
      })
    })
  }

  public scheduleStartupCheck(): void {
    if (!app.isPackaged) return
    setTimeout(() => {
      void this.checkForUpdates(true)
    }, 5000)
  }

  public async checkForUpdates(silent = false): Promise<UpdateState> {
    if (!app.isPackaged) {
      if (!silent) {
        this.emit({
          status: 'dev-mode',
          message: '开发预览模式下无法自动更新，请打包安装 .exe 后使用自动更新功能'
        })
      }
      return this.state
    }

    try {
      await autoUpdater.checkForUpdates()
    } catch (err) {
      if (!silent) {
        this.emit({
          status: 'error',
          message: this.formatFriendlyError(err)
        })
      }
    }
    return this.state
  }

  public async downloadUpdate(): Promise<void> {
    if (!app.isPackaged) return
    try {
      await autoUpdater.downloadUpdate()
    } catch (err) {
      this.emit({
        status: 'error',
        message: this.formatFriendlyError(err)
      })
    }
  }

  public installUpdate(): void {
    if (!app.isPackaged) return
    autoUpdater.quitAndInstall(false, true)
  }
}
