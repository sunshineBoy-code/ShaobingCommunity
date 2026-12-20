import { app } from 'electron'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import type { AppPreferences } from '../shared/types'

export interface RuntimeConfig extends AppPreferences {
  gpuCrashCount: number
}

const DEFAULT_RUNTIME: RuntimeConfig = {
  disableHardwareAcceleration: false,
  closeToTray: false,
  desktopNotifications: true,
  openAtLogin: false,
  gpuCrashCount: 0
}

function getRuntimeConfigPath(): string {
  return join(app.getPath('userData'), 'shaobing-runtime.json')
}

export function getCrashLogDir(): string {
  const dir = join(app.getPath('userData'), 'logs')
  try {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  } catch {
    // ignore
  }
  return dir
}

export function writeCrashLog(category: string, detail: unknown): void {
  try {
    const dir = getCrashLogDir()
    const file = join(dir, 'crash.log')
    const timestamp = new Date().toISOString()
    const text =
      detail instanceof Error
        ? `${detail.name}: ${detail.message}\n${detail.stack || ''}`
        : typeof detail === 'string'
          ? detail
          : JSON.stringify(detail, null, 2)
    appendFileSync(file, `[${timestamp}] [${category}] ${text}\n\n`, 'utf-8')
  } catch {
    // ignore logging failure
  }
}

export function loadRuntimeConfig(): RuntimeConfig {
  try {
    const file = getRuntimeConfigPath()
    if (existsSync(file)) {
      const parsed = JSON.parse(readFileSync(file, 'utf-8')) as Partial<RuntimeConfig>
      return {
        disableHardwareAcceleration: Boolean(parsed.disableHardwareAcceleration),
        closeToTray: Boolean(parsed.closeToTray),
        desktopNotifications:
          typeof parsed.desktopNotifications === 'boolean'
            ? parsed.desktopNotifications
            : DEFAULT_RUNTIME.desktopNotifications,
        openAtLogin: Boolean(parsed.openAtLogin),
        gpuCrashCount: Number(parsed.gpuCrashCount || 0)
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_RUNTIME }
}

export function saveRuntimeConfig(next: Partial<RuntimeConfig>): RuntimeConfig {
  const merged: RuntimeConfig = {
    ...loadRuntimeConfig(),
    ...next
  }
  try {
    writeFileSync(getRuntimeConfigPath(), JSON.stringify(merged, null, 2), 'utf-8')
  } catch {
    // ignore
  }
  return merged
}

export function toPublicPreferences(cfg: RuntimeConfig): AppPreferences {
  return {
    disableHardwareAcceleration: cfg.disableHardwareAcceleration,
    closeToTray: cfg.closeToTray,
    desktopNotifications: cfg.desktopNotifications,
    openAtLogin: cfg.openAtLogin
  }
}
