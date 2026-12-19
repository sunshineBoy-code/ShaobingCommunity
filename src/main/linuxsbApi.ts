import { session } from 'electron'
import type { AuthStatus } from '../shared/types'

export const LINUXSB_ORIGIN = 'https://linux.sb'
export const SESSION_PARTITION = 'persist:linuxsb'

export function getShaobingSession() {
  return session.fromPartition(SESSION_PARTITION)
}

export async function getAuthStatus(): Promise<AuthStatus> {
  try {
    const ses = getShaobingSession()
    const cookies = await ses.cookies.get({ url: LINUXSB_ORIGIN })

    // Use linux.sb's official live notification status endpoint to accurately detect login + unread count
    try {
      const res = await ses.fetch(`${LINUXSB_ORIGIN}/notification_live_badge_status`, {
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        credentials: 'include'
      })
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; unread?: number; user_id?: number }
        if (data && data.ok) {
          const uid = data.user_id ? Number(data.user_id) : 0
          const loggedIn = uid > 0
          return {
            loggedIn,
            userId: loggedIn ? uid : undefined,
            profileUrl: loggedIn ? `${LINUXSB_ORIGIN}/user/${uid}` : undefined,
            notificationsUrl: loggedIn ? `${LINUXSB_ORIGIN}/user/${uid}?tab=notifications` : undefined,
            unreadCount: Number(data.unread || 0),
            cookieCount: cookies.length
          }
        }
      }
    } catch {
      // Fallback to cookie inspection if offline
    }

    const hasSessionCookie = cookies.some((c) =>
      /(PHPSESSID|session|token|auth|uid|user)/i.test(c.name)
    )
    return {
      loggedIn: hasSessionCookie,
      unreadCount: 0,
      cookieCount: cookies.length
    }
  } catch {
    return { loggedIn: false, unreadCount: 0, cookieCount: 0 }
  }
}
