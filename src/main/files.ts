import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import type { Material, MaterialKind } from '@shared/types'
import { Store } from './store'

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tif', '.tiff'])
const AUDIO_EXT = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac'])
const TEXT_EXT = new Set(['.txt', '.md', '.markdown'])

export function kindOfFile(filePath: string): MaterialKind | 'text' {
  const ext = path.extname(filePath).toLowerCase()
  if (IMAGE_EXT.has(ext)) return 'image'
  if (AUDIO_EXT.has(ext)) return 'audio'
  if (TEXT_EXT.has(ext)) return 'text'
  return 'image'
}

export function mimeOfFile(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  const map: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.bmp': 'image/bmp',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
    '.ogg': 'audio/ogg',
    '.flac': 'audio/flac'
  }
  return map[ext] || 'application/octet-stream'
}

export async function importMaterialFiles(store: Store, files: string[]): Promise<Material[]> {
  const imported: Material[] = []
  for (const source of files) {
    try {
      const stat = await fsp.stat(source)
      if (!stat.isFile()) continue
      const kind = kindOfFile(source)
      const baseName = path.basename(source, path.extname(source))
      if (kind === 'text') {
        const content = await fsp.readFile(source, 'utf8')
        imported.push(
          await store.addMaterial({
            name: baseName,
            kind: 'prompt',
            prompt: content.slice(0, 20000)
          })
        )
        continue
      }
      const ext = path.extname(source)
      const target = store.createMaterialPath(ext)
      await fsp.copyFile(source, target)
      imported.push(
        await store.addMaterial({
          name: baseName,
          kind,
          filePath: target,
          mime: mimeOfFile(source),
          size: stat.size
        })
      )
    } catch (error) {
      console.error(`导入素材失败: ${source}`, error)
    }
  }
  return imported
}

export function mediaKey(filePath: string): string {
  return Buffer.from(filePath, 'utf8').toString('base64url')
}

export function decodeMediaKey(key: string): string {
  return Buffer.from(key, 'base64url').toString('utf8')
}

export function isUnderDirectory(filePath: string, dir: string): boolean {
  try {
    const resolved = path.resolve(filePath)
    const resolvedDir = path.resolve(dir)
    return resolved === resolvedDir || resolved.startsWith(resolvedDir + path.sep)
  } catch {
    return false
  }
}

export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true })
}
