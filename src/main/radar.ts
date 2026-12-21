import { app, Notification } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { getShaobingSession, LINUXSB_ORIGIN } from './linuxsbApi'
import { loadRuntimeConfig, writeCrashLog } from './crashGuard'
import type { RadarConfig, RadarHit } from '../shared/types'
import type { MainWindowManager } from './windowManager'

const DEFAULT_RADAR_CONFIG: RadarConfig = {
  enabled: false,
  intervalMinutes: 2,
  keywords: ['随机红包', '抽奖中', 'Claude', 'VPS', '100%可用'],
  excludeKeywords: []
}

const MAX_SEEN_TOPIC_IDS = 500

interface ParsedTopic {
  topicId: string
  url: string
  title: string
  searchText: string
}

function decodeEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code)
      return Number.isFinite(n) ? String.fromCodePoint(n) : ''
    })
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

function parseTopicsFromHtml(html: string): ParsedTopic[] {
  const results: ParsedTopic[] = []
  const byId = new Map<string, ParsedTopic>()

  // Match <a ... href="/topic/12345..." ...>...</a>
  const anchorRe =
    /<a\b[^>]*href=["'](?:https?:\/\/linux\.sb)?(\/topic\/(\d+)(?:[?#][^"']*)?)["'][^>]*>([\s\S]*?)<\/a>/gi

  let match: RegExpExecArray | null
  while ((match = anchorRe.exec(html)) !== null) {
    const topicId = match[2]
    const rawInner = match[3] || ''
    const title = stripTags(rawInner)

    // Skip numeric pagination links ("2", "3", "24") or empty icons
    if (!title || title.length < 3 || /^\d+$/.test(title)) continue
    if (byId.has(topicId)) continue

    // Grab surrounding text window so adjacent badges (e.g. 随机红包 / 抽奖中 / 100%可用) are searchable
    const startIdx = Math.max(0, match.index - 160)
    const endIdx = Math.min(html.length, match.index + match[0].length + 420)
    const snippet = stripTags(html.slice(startIdx, endIdx))

    const topic: ParsedTopic = {
      topicId,
      url: `${LINUXSB_ORIGIN}/topic/${topicId}`,
      title: title.slice(0, 120),
      searchText: `${title} ${snippet}`.toLowerCase()
    }
    byId.set(topicId, topic)
    results.push(topic)
    if (results.length >= 60) break
  }

  return results
}

export class TopicRadarManager {
  private windowManager: MainWindowManager
  private onShowWindow: () => void
  private configPath: string
  private hitsPath: string
  private config: RadarConfig = { ...DEFAULT_RADAR_CONFIG }
  private hits: RadarHit[] = []
  private seenTopicIds = new Set<string>()
  private baselineSeeded = false
  private timer: NodeJS.Timeout | null = null
  private resumeTimer: NodeJS.Timeout | null = null
  private paused = false
  private scanning = false

  constructor(windowManager: MainWindowManager, onShowWindow: () => void) {
    this.windowManager = windowManager
    this.onShowWindow = onShowWindow
    this.configPath = join(app.getPath('userData'), 'shaobing-radar.json')
    this.hitsPath = join(app.getPath('userData'), 'shaobing-radar-hits.json')
    this.loadState()
  }

  private loadState(): void {
    try {
      if (existsSync(this.configPath)) {
        const parsed = JSON.parse(readFileSync(this.configPath, 'utf-8')) as Partial<RadarConfig>
        this.config = {
          enabled: Boolean(parsed.enabled),
          intervalMinutes: this.clampInterval(parsed.intervalMinutes),
          keywords: Array.isArray(parsed.keywords)
            ? parsed.keywords
                .map((k) => String(k || '').trim())
                .filter(Boolean)
                .slice(0, 30)
            : [...DEFAULT_RADAR_CONFIG.keywords],
          excludeKeywords: Array.isArray(parsed.excludeKeywords)
            ? parsed.excludeKeywords
                .map((k) => String(k || '').trim())
                .filter(Boolean)
                .slice(0, 30)
            : []
        }
      }
    } catch {
      this.config = { ...DEFAULT_RADAR_CONFIG }
    }

    try {
      if (existsSync(this.hitsPath)) {
        const parsed = JSON.parse(readFileSync(this.hitsPath, 'utf-8'))
        if (Array.isArray(parsed)) {
          this.hits = (parsed as RadarHit[]).slice(0, 30)
        }
      }
    } catch {
      this.hits = []
    }
  }

  private clampInterval(val: unknown): number {
    const n = Math.round(Number(val))
    if (!Number.isFinite(n)) return 2
    return Math.min(30, Math.max(1, n))
  }

  private saveConfig(): void {
    try {
      writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf-8')
    } catch {
      // ignore
    }
  }

  private saveHits(): void {
    try {
      writeFileSync(this.hitsPath, JSON.stringify(this.hits.slice(0, 30), null, 2), 'utf-8')
    } catch {
      // ignore
    }
  }

  private emitHits(): void {
    this.windowManager.sendToRenderer('shaobing:radar-hits', this.getHits())
  }

  public init(): void {
    this.reschedule()
    if (this.config.enabled) {
      // Seed baseline silently after app settles
      setTimeout(() => {
        void this.scan(false, true)
      }, 8000)
    }
  }

  public getConfig(): RadarConfig {
    return {
      enabled: this.config.enabled,
      intervalMinutes: this.config.intervalMinutes,
      keywords: [...this.config.keywords],
      excludeKeywords: [...(this.config.excludeKeywords || [])]
    }
  }

  public getHits(): RadarHit[] {
    return [...this.hits]
  }

  public updateConfig(next: RadarConfig): RadarConfig {
    const wasEnabled = this.config.enabled
    const uniqueKeywords = Array.from(
      new Set(
        (Array.isArray(next.keywords) ? next.keywords : [])
          .map((k) => String(k || '').trim())
          .filter(Boolean)
      )
    ).slice(0, 30)

    const uniqueExcludes = Array.from(
      new Set(
        (Array.isArray(next.excludeKeywords) ? next.excludeKeywords : [])
          .map((k) => String(k || '').trim())
          .filter(Boolean)
      )
    ).slice(0, 30)

    this.config = {
      enabled: Boolean(next.enabled),
      intervalMinutes: this.clampInterval(next.intervalMinutes),
      keywords: uniqueKeywords,
      excludeKeywords: uniqueExcludes
    }
    this.saveConfig()
    this.reschedule()

    if (!wasEnabled && this.config.enabled && !this.baselineSeeded) {
      void this.scan(false, true)
    }

    return this.getConfig()
  }

  public clearHits(): void {
    this.hits = []
    this.saveHits()
    this.emitHits()
  }

  private reschedule(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    if (!this.config.enabled || this.paused) return
    const ms = this.config.intervalMinutes * 60 * 1000
    this.timer = setInterval(() => {
      void this.scan(false, false)
    }, ms)
  }

  public pause(): void {
    this.paused = true
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    if (this.resumeTimer) {
      clearTimeout(this.resumeTimer)
      this.resumeTimer = null
    }
  }

  public resume(): void {
    if (!this.paused) return
    this.paused = false
    this.reschedule()
    if (this.config.enabled) {
      this.resumeTimer = setTimeout(() => {
        this.resumeTimer = null
        void this.scan(false, false)
      }, 5000)
    }
  }

  private rememberTopicId(topicId: string): void {
    this.seenTopicIds.add(topicId)
    if (this.seenTopicIds.size > MAX_SEEN_TOPIC_IDS) {
      const excess = this.seenTopicIds.size - MAX_SEEN_TOPIC_IDS
      let removed = 0
      for (const oldId of this.seenTopicIds) {
        this.seenTopicIds.delete(oldId)
        removed += 1
        if (removed >= excess) break
      }
    }
  }

  private notifyHit(hit: RadarHit, extraCount = 0): void {
    if (!Notification.isSupported()) return
    const prefs = loadRuntimeConfig()
    const appLabel = prefs.disguiseEnabled && prefs.disguiseTitle ? prefs.disguiseTitle : '烧饼社区'
    try {
      const n = new Notification({
        title: `${appLabel} · 新帖雷达`,
        body:
          extraCount > 0
            ? `命中「${hit.keyword}」等 ${extraCount + 1} 条新帖：${hit.title}`
            : `命中关键词「${hit.keyword}」：${hit.title}`,
        icon: this.windowManager.resolveAppIcon()
      })
      n.on('click', () => {
        this.onShowWindow()
        this.windowManager.sendToRenderer('shaobing:open-url', {
          title: hit.title,
          url: hit.topicUrl
        })
      })
      n.show()
    } catch (err) {
      writeCrashLog('radar-notification', err)
    }
  }

  public async scanNow(): Promise<RadarHit[]> {
    await this.scan(true, false)
    return this.getHits()
  }

  private async scan(isManual: boolean, seedOnly: boolean): Promise<void> {
    if (this.scanning) return
    const keywords = this.config.keywords
      .map((k) => k.trim())
      .filter((k) => k.length > 0)

    if (!seedOnly && keywords.length === 0) return

    this.scanning = true
    try {
      const ses = getShaobingSession()
      let html = ''
      for (const target of [`${LINUXSB_ORIGIN}/?sort=post`, `${LINUXSB_ORIGIN}/`]) {
        try {
          const res = await ses.fetch(target, {
            credentials: 'include',
            headers: {
              Accept: 'text/html,application/xhtml+xml'
            }
          })
          if (res.ok) {
            html = await res.text()
            if (html.includes('/topic/')) break
          }
        } catch {
          // try fallback
        }
      }

      if (!html) return
      const topics = parseTopicsFromHtml(html)
      if (topics.length === 0) return

      if (seedOnly || (!this.baselineSeeded && !isManual)) {
        for (const t of topics) this.rememberTopicId(t.topicId)
        this.baselineSeeded = true
        return
      }

      const excludeLower = (this.config.excludeKeywords || [])
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k.length > 0)
      const existingHitUrls = new Set(this.hits.map((h) => h.topicUrl))
      const freshMatches: RadarHit[] = []

      for (const topic of topics) {
        const alreadySeen = this.seenTopicIds.has(topic.topicId)
        this.rememberTopicId(topic.topicId)

        if (!isManual && alreadySeen) continue
        if (existingHitUrls.has(topic.url)) continue

        if (excludeLower.length > 0 && excludeLower.some((ex) => topic.searchText.includes(ex))) {
          continue
        }

        const matchedKeyword = keywords.find((kw) =>
          topic.searchText.includes(kw.toLowerCase())
        )
        if (!matchedKeyword) continue

        freshMatches.push({
          id: `${topic.topicId}-${Date.now()}`,
          topicUrl: topic.url,
          title: topic.title,
          keyword: matchedKeyword,
          matchedAt: Date.now()
        })
        existingHitUrls.add(topic.url)
        if (freshMatches.length >= (isManual ? 5 : 3)) break
      }

      this.baselineSeeded = true

      if (freshMatches.length > 0) {
        this.hits = [...freshMatches, ...this.hits].slice(0, 30)
        this.saveHits()
        this.emitHits()
        this.notifyHit(freshMatches[0], freshMatches.length - 1)
      }
    } catch (err) {
      writeCrashLog('radar-scan', err)
    } finally {
      this.scanning = false
    }
  }

  public dispose(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    if (this.resumeTimer) {
      clearTimeout(this.resumeTimer)
      this.resumeTimer = null
    }
  }
}
