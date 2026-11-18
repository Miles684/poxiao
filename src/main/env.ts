import fs from 'node:fs'
import path from 'node:path'

export interface ArkEnvConfig {
  apiKey: string
  baseUrl: string
  chatModel: string
  imageModel: string
  imageResolution: '1K' | '1.5K' | '2K'
  imageRatio: string
  imageWatermark: boolean
  ffmpegPath: string
  cliPath: string
}

const DEFAULTS: Omit<ArkEnvConfig, 'apiKey'> = {
  baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
  chatModel: 'deepseek-v4-1-flash-261017',
  imageModel: 'doubao-seedream-5-0-flash-260915',
  imageResolution: '2K',
  imageRatio: '16:9',
  imageWatermark: false,
  ffmpegPath: 'ffmpeg',
  cliPath: 'dreamina-canvas'
}

export class EnvService {
  readonly envPath: string

  constructor(envPath: string) {
    this.envPath = envPath
    this.ensureTemplate()
  }

  private parseFile(): Record<string, string> {
    try {
      if (!fs.existsSync(this.envPath)) return {}
      const result: Record<string, string> = {}
      const text = fs.readFileSync(this.envPath, 'utf8')
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith('#')) continue
        const index = trimmed.indexOf('=')
        if (index <= 0) continue
        const key = trimmed.slice(0, index).trim()
        let value = trimmed.slice(index + 1).trim()
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1)
        }
        result[key] = value
      }
      return result
    } catch {
      return {}
    }
  }

  private ensureTemplate(): void {
    try {
      fs.mkdirSync(path.dirname(this.envPath), { recursive: true })
      if (!fs.existsSync(this.envPath)) {
        fs.writeFileSync(this.envPath, this.template(), 'utf8')
      }
    } catch {
      // A read-only install directory is tolerated; the app can still run without a key.
    }
  }

  private template(values: Partial<Record<string, string>> = {}): string {
    const v = { ...this.parseFile(), ...values }
    return [
      '# 破晓 · 本地模型配置',
      '# 修改后保存，重新打开客户端或点击“保存配置”即可生效。',
      '# 火山方舟 API Key',
      `ARK_API_KEY=${v.ARK_API_KEY ?? ''}`,
      `ARK_BASE_URL=${v.ARK_BASE_URL ?? DEFAULTS.baseUrl}`,
      '# DeepSeek V4.1 Flash：剧本、分镜、绘图与视频提示词',
      `ARK_CHAT_MODEL=${v.ARK_CHAT_MODEL ?? DEFAULTS.chatModel}`,
      '# Seedream 5.0 Flash：角色与场景参考图',
      `ARK_IMAGE_MODEL=${v.ARK_IMAGE_MODEL ?? DEFAULTS.imageModel}`,
      `ARK_IMAGE_RESOLUTION=${v.ARK_IMAGE_RESOLUTION ?? DEFAULTS.imageResolution}`,
      `ARK_IMAGE_RATIO=${v.ARK_IMAGE_RATIO ?? DEFAULTS.imageRatio}`,
      `ARK_IMAGE_WATERMARK=${v.ARK_IMAGE_WATERMARK ?? String(DEFAULTS.imageWatermark)}`,
      '',
      '# 即梦画布 CLI',
      `DREAMINA_CLI_PATH=${v.DREAMINA_CLI_PATH ?? DEFAULTS.cliPath}`,
      '# 本地 FFmpeg 路径（用于合成完整成片）',
      `FFMPEG_PATH=${v.FFMPEG_PATH ?? DEFAULTS.ffmpegPath}`,
      ''
    ].join('\n')
  }

  read(): ArkEnvConfig {
    const values = { ...this.parseFile() }
    const apiKey = values.ARK_API_KEY || process.env.ARK_API_KEY || ''
    const resolution = values.ARK_IMAGE_RESOLUTION || DEFAULTS.imageResolution
    return {
      apiKey,
      baseUrl: (values.ARK_BASE_URL || process.env.ARK_BASE_URL || DEFAULTS.baseUrl).replace(/\/+$/, ''),
      chatModel: values.ARK_CHAT_MODEL || process.env.ARK_CHAT_MODEL || DEFAULTS.chatModel,
      imageModel: values.ARK_IMAGE_MODEL || process.env.ARK_IMAGE_MODEL || DEFAULTS.imageModel,
      imageResolution: (resolution === '1K' || resolution === '1.5K' || resolution === '2K'
        ? resolution
        : DEFAULTS.imageResolution) as '1K' | '1.5K' | '2K',
      imageRatio: values.ARK_IMAGE_RATIO || DEFAULTS.imageRatio,
      imageWatermark: String(values.ARK_IMAGE_WATERMARK || DEFAULTS.imageWatermark) === 'true',
      ffmpegPath: values.FFMPEG_PATH || process.env.FFMPEG_PATH || DEFAULTS.ffmpegPath,
      cliPath: values.DREAMINA_CLI_PATH || process.env.DREAMINA_CLI_PATH || DEFAULTS.cliPath
    }
  }

  write(values: Partial<ArkEnvConfig> & { apiKey?: string }): ArkEnvConfig {
    const current = this.read()
    const next = {
      apiKey: (values.apiKey && values.apiKey.trim()) || current.apiKey,
      baseUrl: values.baseUrl ?? current.baseUrl,
      chatModel: values.chatModel ?? current.chatModel,
      imageModel: values.imageModel ?? current.imageModel,
      imageResolution: values.imageResolution ?? current.imageResolution,
      imageRatio: values.imageRatio ?? current.imageRatio,
      imageWatermark: values.imageWatermark ?? current.imageWatermark,
      ffmpegPath: values.ffmpegPath ?? current.ffmpegPath,
      cliPath: values.cliPath ?? current.cliPath
    }
    const env = {
      ARK_API_KEY: next.apiKey,
      ARK_BASE_URL: next.baseUrl,
      ARK_CHAT_MODEL: next.chatModel,
      ARK_IMAGE_MODEL: next.imageModel,
      ARK_IMAGE_RESOLUTION: next.imageResolution,
      ARK_IMAGE_RATIO: next.imageRatio,
      ARK_IMAGE_WATERMARK: String(next.imageWatermark),
      FFMPEG_PATH: next.ffmpegPath,
      DREAMINA_CLI_PATH: next.cliPath
    }
    fs.mkdirSync(path.dirname(this.envPath), { recursive: true })
    fs.writeFileSync(this.envPath, this.template(env), 'utf8')
    if (next.apiKey) process.env.ARK_API_KEY = next.apiKey
    if (values.ffmpegPath) process.env.FFMPEG_PATH = values.ffmpegPath
    if (values.cliPath) process.env.DREAMINA_CLI_PATH = values.cliPath
    return this.read()
  }

  publicInfo() {
    return {
      baseUrl: this.read().baseUrl,
      chatModel: this.read().chatModel,
      imageModel: this.read().imageModel,
      imageResolution: this.read().imageResolution,
      imageRatio: this.read().imageRatio,
      imageWatermark: this.read().imageWatermark,
      hasApiKey: Boolean(this.read().apiKey),
      apiKeyMasked: maskKey(this.read().apiKey)
    }
  }
}

export function maskKey(key: string): string {
  if (!key) return ''
  if (key.length <= 10) return '••••••••'
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`
}

export const envDefaults = DEFAULTS
