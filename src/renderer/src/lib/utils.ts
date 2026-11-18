export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}

export function formatDate(value?: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date)
}

export function formatDateTime(value?: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

export function relativeTime(value?: string): string {
  if (!value) return ''
  const diff = Date.now() - new Date(value).getTime()
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  return formatDate(value)
}

export function safeError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || '操作失败')
  return raw
    .replace(/^Error invoking remote method '[^']+': Error: /, '')
    .replace(/^Error: /, '')
}

export function empty(value?: string | null): boolean {
  return !value || !String(value).trim()
}

export const STEP_NAMES = ['剧本创作', '分镜设计', '视觉资产', '视频提示词', '分镜成片'] as const

export const STEP_DESCRIPTIONS = [
  '把创意发展成完整剧本，并提取角色与场景。',
  '将剧本拆解为逐镜可执行的分镜画面。',
  '为角色与场景生成绘图提示词及参考图资产。',
  '把每个分镜转换为可驱动视频模型的提示词。',
  '选择资产与模型，逐镜生成并合成成片。'
]

export const RATIOS = ['16:9', '9:16', '4:3', '3:4', '1:1', '3:2', '2:3', '21:9']

export const STYLE_PRESETS = [
  '电影写实',
  '东方诗意',
  '黑色电影',
  '复古胶片',
  '赛博霓虹',
  '自然纪录',
  '北欧极简',
  '手绘动画'
]

export function progressOf(completedSteps: number[]): number {
  return Math.round((new Set(completedSteps).size / 5) * 100)
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return `${text.slice(0, length).trim()}…`
}

export function isImagePath(path?: string): boolean {
  if (!path) return false
  return /\.(png|jpe?g|webp|gif|bmp)$/i.test(path)
}
