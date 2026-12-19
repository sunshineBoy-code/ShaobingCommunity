import type { ShaobingBridge } from '../shared/types'

declare global {
  interface Window {
    shaobing: ShaobingBridge
  }
}

export {}
