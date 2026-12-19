export interface BoardItem {
  id: string
  name: string
  url: string
}

export interface SortTabItem {
  id: string
  label: string
  url: string
}

export const FORUM_BOARDS: BoardItem[] = [
  { id: 'all', name: '全部', url: 'https://linux.sb/' },
  { id: '1', name: '错误地方', url: 'https://linux.sb/forum/1' },
  { id: '4', name: '技术交流', url: 'https://linux.sb/forum/4' },
  { id: '3', name: '资源分享', url: 'https://linux.sb/forum/3' },
  { id: '2', name: '福利放送', url: 'https://linux.sb/forum/2' },
  { id: '5', name: '求助问答', url: 'https://linux.sb/forum/5' },
  { id: '7', name: '深度思考', url: 'https://linux.sb/forum/7' },
  { id: '8', name: '我要推广', url: 'https://linux.sb/forum/8' },
  { id: '6', name: '社区治理', url: 'https://linux.sb/forum/6' },
  { id: '9', name: '社区公告', url: 'https://linux.sb/forum/9' },
  { id: '10', name: '大禹治水', url: 'https://linux.sb/forum/10' }
]

export const FEED_SORT_TABS: SortTabItem[] = [
  { id: 'comment', label: '新评论', url: 'https://linux.sb/index.php?sort=comment' },
  { id: 'post', label: '新帖子', url: 'https://linux.sb/index.php?sort=post' },
  { id: 'featured', label: '精华', url: 'https://linux.sb/topic_featured' },
  { id: 'hot', label: '热议', url: 'https://linux.sb/hot_discussions' },
  { id: 'lucky', label: '抽奖', url: 'https://linux.sb/index.php?sort=lucky' },
  { id: 'card', label: '发卡', url: 'https://linux.sb/index.php?sort=card' },
  { id: 'red_packet', label: '红包', url: 'https://linux.sb/index.php?sort=red_packet' },
  { id: 'following', label: '关注', url: 'https://linux.sb/index.php?sort=following' },
  { id: 'vote', label: '优选', url: 'https://linux.sb/resource_vote_ranking' },
  { id: 'footprint', label: '足迹', url: 'https://linux.sb/unread_topic_notice_footprint' }
]
