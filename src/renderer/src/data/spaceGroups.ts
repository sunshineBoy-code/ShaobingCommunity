import type { SpaceLinkItem } from '../../../shared/types'

export interface SpaceGroupDef {
  id: string
  title: string
  dotColor: string
  keywords: string[]
}

export interface ResolvedSpaceItem {
  label: string
  url: string
  iconKey: string
  isNotification?: boolean
}

export interface ResolvedSpaceGroup {
  id: string
  title: string
  dotColor: string
  items: ResolvedSpaceItem[]
}

export const SPACE_GROUPS: SpaceGroupDef[] = [
  {
    id: 'content',
    title: '内容与互动',
    dotColor: '#38bdf8',
    keywords: ['我的主题', '我的回帖', '我的收藏', '我的通知', '我的私信', '我的附件']
  },
  {
    id: 'assets',
    title: '资产与交易',
    dotColor: '#f59e0b',
    keywords: ['我的烧饼', '我的积分', '我的订单', '邀请中心', '我的置顶', '我的广告']
  },
  {
    id: 'growth',
    title: '成长与社区',
    dotColor: '#34d399',
    keywords: ['我的称号', '社区活跃度', '我的节点']
  },
  {
    id: 'prefs',
    title: '偏好与安全',
    dotColor: '#a78bfa',
    keywords: ['个人设置', '我的签名', '我的隐私', '屏蔽名单']
  }
]

const ICON_KEYWORD_MAP: Array<[string, string]> = [
  ['主题', 'file-text'],
  ['回帖', 'message-square'],
  ['收藏', 'star'],
  ['通知', 'bell'],
  ['私信', 'mail'],
  ['附件', 'paperclip'],
  ['烧饼', 'wallet'],
  ['积分', 'coins'],
  ['订单', 'receipt'],
  ['邀请', 'user-plus'],
  ['置顶', 'pin'],
  ['广告', 'megaphone'],
  ['称号', 'award'],
  ['活跃', 'activity'],
  ['节点', 'hash'],
  ['个人设置', 'sliders'],
  ['签名', 'pen-tool'],
  ['隐私', 'lock'],
  ['屏蔽', 'shield-ban']
]

function resolveIconKey(label: string): string {
  for (const [kw, icon] of ICON_KEYWORD_MAP) {
    if (label.includes(kw)) return icon
  }
  return 'link'
}

export function buildFallbackSpaceLinks(userId?: number): SpaceLinkItem[] {
  const uidBase = userId ? `https://linux.sb/user/${userId}` : 'https://linux.sb/profile'
  return [
    { label: '我的主题', url: userId ? `${uidBase}?tab=topics` : uidBase },
    { label: '我的回帖', url: userId ? `${uidBase}?tab=replies` : uidBase },
    { label: '我的收藏', url: userId ? `${uidBase}?tab=favorites` : uidBase },
    { label: '我的通知', url: userId ? `${uidBase}?tab=notifications` : uidBase },
    { label: '我的私信', url: 'https://linux.sb/direct_messages' },
    { label: '我的附件', url: userId ? `${uidBase}?tab=attachments` : uidBase },
    { label: '我的烧饼', url: 'https://linux.sb/profile' },
    { label: '我的积分', url: 'https://linux.sb/profile' },
    { label: '我的订单', url: 'https://linux.sb/profile' },
    { label: '邀请中心', url: 'https://linux.sb/profile' },
    { label: '我的置顶', url: 'https://linux.sb/profile' },
    { label: '我的广告', url: 'https://linux.sb/profile' },
    { label: '我的称号', url: 'https://linux.sb/profile' },
    { label: '社区活跃度', url: uidBase },
    { label: '我的节点', url: 'https://linux.sb/profile' },
    { label: '个人设置', url: 'https://linux.sb/profile' },
    { label: '我的签名', url: 'https://linux.sb/profile' },
    { label: '我的隐私', url: 'https://linux.sb/profile' },
    { label: '屏蔽名单', url: 'https://linux.sb/user_block' }
  ]
}

export function groupSpaceLinks(
  liveLinks: SpaceLinkItem[],
  userId?: number
): ResolvedSpaceGroup[] {
  const source = liveLinks.length > 0 ? liveLinks : buildFallbackSpaceLinks(userId)

  // Deduplicate by label while ensuring 个人设置 (/profile) is always present
  const dedupMap = new Map<string, SpaceLinkItem>()
  for (const item of source) {
    const cleanLabel = item.label.trim()
    if (!cleanLabel || !item.url) continue
    if (!dedupMap.has(cleanLabel)) {
      dedupMap.set(cleanLabel, { label: cleanLabel, url: item.url })
    }
  }
  if (!dedupMap.has('个人设置')) {
    dedupMap.set('个人设置', { label: '个人设置', url: 'https://linux.sb/profile' })
  }

  const buckets = new Map<string, ResolvedSpaceItem[]>()
  for (const g of SPACE_GROUPS) {
    buckets.set(g.id, [])
  }
  const extraItems: ResolvedSpaceItem[] = []

  for (const item of dedupMap.values()) {
    const resolved: ResolvedSpaceItem = {
      label: item.label,
      url: item.url,
      iconKey: resolveIconKey(item.label),
      isNotification: item.label.includes('通知')
    }

    let placed = false
    for (const g of SPACE_GROUPS) {
      if (g.keywords.some((kw) => item.label.includes(kw))) {
        buckets.get(g.id)!.push(resolved)
        placed = true
        break
      }
    }
    if (!placed) {
      extraItems.push(resolved)
    }
  }

  // Sort items inside each group in canonical keyword order
  const result: ResolvedSpaceGroup[] = []
  for (const g of SPACE_GROUPS) {
    const list = buckets.get(g.id) || []
    list.sort((a, b) => {
      const ia = g.keywords.findIndex((kw) => a.label.includes(kw))
      const ib = g.keywords.findIndex((kw) => b.label.includes(kw))
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    })
    if (list.length > 0) {
      result.push({
        id: g.id,
        title: g.title,
        dotColor: g.dotColor,
        items: list
      })
    }
  }

  if (extraItems.length > 0) {
    result.push({
      id: 'more',
      title: '更多功能',
      dotColor: '#94a3b8',
      items: extraItems
    })
  }

  return result
}
