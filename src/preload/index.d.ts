import type { DawnAPI } from '../shared/api'

declare global {
  interface Window {
    dawn: DawnAPI
  }
}

export {}
