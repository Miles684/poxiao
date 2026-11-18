import type { VideoPromptModel } from './types'

export interface VideoPromptModelOption {
  id: VideoPromptModel
  label: string
  vendor: string
  language: string
  structure: string
  note: string
}

export const DEFAULT_VIDEO_PROMPT_MODEL: VideoPromptModel = 'seedance-2.5'

export const VIDEO_PROMPT_MODELS: VideoPromptModelOption[] = [
  {
    id: 'seedance-2.5',
    label: 'Seedance 2.5',
    vendor: '即梦',
    language: '中文',
    structure: '结构化导演提示词',
    note: '素材对照 · 一句话概述 · 镜头时间轴 · 贯穿设定 · 负向控制'
  },
  {
    id: 'seedance-2.0',
    label: 'Seedance 2.0',
    vendor: '即梦',
    language: '中文',
    structure: '进阶公式',
    note: '主体 · 动作 · 环境 · 光影 · 运镜 · 风格 · 画质 · 约束'
  },
  {
    id: 'minimax-h3',
    label: 'MiniMax H3',
    vendor: 'MiniMax',
    language: 'English',
    structure: 'Ref2VA 六段 / T2VA 三段',
    note: '严格字段顺序 · 参考标签 · 镜头时间戳；台词保留中文'
  }
]

export function isVideoPromptModel(value: unknown): value is VideoPromptModel {
  return VIDEO_PROMPT_MODELS.some((model) => model.id === value)
}

export function resolveVideoPromptModel(value: unknown): VideoPromptModel {
  return isVideoPromptModel(value) ? value : DEFAULT_VIDEO_PROMPT_MODEL
}

export function videoPromptModelMeta(value: unknown): VideoPromptModelOption {
  const id = resolveVideoPromptModel(value)
  return VIDEO_PROMPT_MODELS.find((model) => model.id === id) as VideoPromptModelOption
}
