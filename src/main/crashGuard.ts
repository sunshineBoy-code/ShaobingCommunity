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
  windowOpacity: 1,
  disguiseEnabled: false,
  disguiseTitle: '文档阅读器',
  tabSleepEnabled: true,
  tabSleepMinutes: 10,
  gpuCrashCount: 0
}

let cachedRuntimeConfig: RuntimeConfig | null = null

function clampOpacity(raw: unknown): number {
  const n = Number(raw)
  if (!Number.isFinite(n)) return 1
  return Math.round(Math.min(1, Math.max(0.45, n)) * 100) / 100
}

function clampSleepMinutes(raw: unknown): number {
  const n = Math.round(Number(raw))
  if (!Number.isFinite(n)) return 10
  return Math.min(60, Math.max(3, n))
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
  if (cachedRuntimeConfig) {
    return { ...cachedRuntimeConfig }
  }
  try {
    const file = getRuntimeConfigPath()
    if (existsSync(file)) {
      const parsed = JSON.parse(readFileSync(file, 'utf-8')) as Partial<RuntimeConfig>
      cachedRuntimeConfig = {
        disableHardwareAcceleration: Boolean(parsed.disableHardwareAcceleration),
        closeToTray: Boolean(parsed.closeToTray),
        desktopNotifications:
          typeof parsed.desktopNotifications === 'boolean'
            ? parsed.desktopNotifications
            : DEFAULT_RUNTIME.desktopNotifications,
        openAtLogin: Boolean(parsed.openAtLogin),
        windowOpacity:
          parsed.windowOpacity !== undefined ? clampOpacity(parsed.windowOpacity) : 1,
        disguiseEnabled: Boolean(parsed.disguiseEnabled),
        disguiseTitle:
          typeof parsed.disguiseTitle === 'string' && parsed.disguiseTitle.trim()
            ? parsed.disguiseTitle.trim().slice(0, 32)
            : DEFAULT_RUNTIME.disguiseTitle,
        tabSleepEnabled:
          typeof parsed.tabSleepEnabled === 'boolean'
            ? parsed.tabSleepEnabled
            : DEFAULT_RUNTIME.tabSleepEnabled,
        tabSleepMinutes:
          parsed.tabSleepMinutes !== undefined
            ? clampSleepMinutes(parsed.tabSleepMinutes)
            : DEFAULT_RUNTIME.tabSleepMinutes,
        gpuCrashCount: Number(parsed.gpuCrashCount || 0)
      }
      return { ...cachedRuntimeConfig }
    }
  } catch {
    // ignore
  }
  cachedRuntimeConfig = { ...DEFAULT_RUNTIME }
  return { ...cachedRuntimeConfig }
}

export function saveRuntimeConfig(next: Partial<RuntimeConfig>): RuntimeConfig {
  const prev = loadRuntimeConfig()
  const merged: RuntimeConfig = {
    ...prev,
    ...next,
    windowOpacity:
      next.windowOpacity !== undefined ? clampOpacity(next.windowOpacity) : prev.windowOpacity,
    disguiseTitle:
      typeof next.disguiseTitle === 'string'
        ? (next.disguiseTitle.trim().slice(0, 32) || DEFAULT_RUNTIME.disguiseTitle)
        : prev.disguiseTitle,
    tabSleepMinutes:
      next.tabSleepMinutes !== undefined
        ? clampSleepMinutes(next.tabSleepMinutes)
        : prev.tabSleepMinutes
  }
  cachedRuntimeConfig = { ...merged }
  try {
    writeFileSync(getRuntimeConfigPath(), JSON.stringify(merged, null, 2), 'utf-8')
  } catch {
    // ignore
  }
  return { ...merged }
}

export function toPublicPreferences(cfg: RuntimeConfig): AppPreferences {
  return {
    disableHardwareAcceleration: cfg.disableHardwareAcceleration,
    closeToTray: cfg.closeToTray,
    desktopNotifications: cfg.desktopNotifications,
    openAtLogin: cfg.openAtLogin,
    windowOpacity: cfg.windowOpacity,
    disguiseEnabled: cfg.disguiseEnabled,
    disguiseTitle: cfg.disguiseTitle,
    tabSleepEnabled: cfg.tabSleepEnabled,
    tabSleepMinutes: cfg.tabSleepMinutes
  }
}
