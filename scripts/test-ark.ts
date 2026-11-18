import http from 'node:http'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { ArkService } from '../src/main/ark'
import { EnvService } from '../src/main/env'
import { Store } from '../src/main/store'

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO2Z1XcAAAAASUVORK5CYII=',
  'base64'
)

const scriptPayload = {
  title: '潮汐来信',
  logline: '一个邮差把信送到一座只在涨潮时出现的图书馆。',
  synopsis: '测试梗概',
  genre: '诗意悬疑',
  tone: '潮湿、安静',
  theme: '抵达',
  visualStyle: '冷青灰与旧金色，胶片颗粒',
  script: '1. 外景 · 潮间带 · 黎明\n\n海雾退去。邮差走向图书馆。\n\n邮差\n这封信终于到了。',
  characters: [
    {
      name: '周屿',
      role: '主角',
      gender: '男',
      age: '34岁',
      oneLine: '一个不肯把信退回的邮差。',
      description: '在海岸线上送了十年信。',
      personality: '固执、安静',
      appearance: '深蓝邮差制服，湿透的短发，旧帆布邮包',
      motivation: '把最后一封信送到。',
      arc: '学会放下。'
    }
  ],
  scenes: [
    {
      name: '潮间带图书馆',
      type: '外景',
      description: '涨潮时才会出现的旧图书馆。',
      time: '黎明',
      atmosphere: '潮湿、神圣',
      location: '东海潮间带'
    }
  ]
}

const storyboardPayload = {
  totalDuration: 12,
  styleNote: '海雾与旧金色台灯形成对照。',
  notes: '镜头 2 为情绪落点。',
  shots: [
    {
      number: 1,
      title: '潮水退去',
      sceneName: '潮间带图书馆',
      shotSize: '大远景',
      cameraAngle: '俯拍',
      cameraMove: '缓慢推近',
      duration: 5,
      description: '海雾退去，一座图书馆从潮间带露出来。',
      action: '邮差从画面左侧走入。',
      dialogue: '',
      sound: '海浪',
      transition: '硬切'
    },
    {
      number: 2,
      title: '最后一封信',
      sceneName: '潮间带图书馆',
      shotSize: '特写',
      cameraAngle: '平视',
      cameraMove: '固定',
      duration: 7,
      description: '邮差的手把信放进旧木箱。',
      action: '他松手，退后一步。',
      dialogue: '周屿：这封信终于到了。',
      sound: '木头轻响',
      transition: '淡出'
    }
  ]
}

async function listen(server: http.Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('测试服务启动失败')
  return address.port
}

async function main() {
  let imageRequests = 0
  const server = http.createServer(async (req, res) => {
    if (req.url === '/image.png') {
      res.writeHead(200, { 'Content-Type': 'image/png' })
      res.end(png)
      return
    }
    if (req.method !== 'POST') {
      res.writeHead(404)
      res.end('not found')
      return
    }
    let body = ''
    for await (const chunk of req) body += chunk
    const json = JSON.parse(body)
    const system = String(json.messages?.[0]?.content || '')
    if (req.url?.endsWith('/images/generations')) {
      imageRequests += 1
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(
        JSON.stringify({
          model: json.model,
          data: [{ url: `http://127.0.0.1:${port}/image.png`, output_format: 'png', size: json.size }]
        })
      )
      return
    }
    let content = ''
    if (system.includes('连接测试助手')) content = 'OK'
    else if (system.includes('资深电影编剧')) content = JSON.stringify(scriptPayload)
    else if (system.includes('分镜导演')) content = JSON.stringify(storyboardPayload)
    else if (system.includes('视觉概念设计师'))
      content = JSON.stringify({ prompt: '电影感测试参考图，冷青色调，85毫米镜头，无文字' })
    else if (system.includes('本地化'))
      content = JSON.stringify({ prompt: '电影感角色定妆照，柔和侧光，浅景深，真实的皮肤质感' })
    else if (system.includes('AI 视频导演')) {
      if (system.includes('【本次目标模型】MiniMax H3')) {
        content = JSON.stringify({
          shots: [
            {
              number: 1,
              mode: 'ref2va',
              subjectDefinitions:
                '<Subject 1> is the postman in <Picture 1>, with short black hair and a dark-grey uniform.\n<Subject 2> is the foggy harbor in <Picture 2>, with wet concrete and sodium lights.',
              summary:
                '[reference generation] The postman enters the foggy harbor and stops at a mooring bollard.',
              retentionAnalysis:
                '<Subject 1> (appears in [Shot 1]): fully_preserved - the facial features and uniform are retained.\n<Subject 2> (appears in [Shot 1]): fully_preserved - the wet concrete and sodium lights are retained.',
              detailedDescription:
                '[Shot 1] A realistic cinematic shot in cool blue-grey fog. <Subject 1> walks out of the fog and stops at a bollard. The camera pushes in slowly to a medium shot.',
              overallSoundscape:
                'Gentle waves, a distant ship horn, and soft footsteps on wet concrete.',
              nonDiegeticMusic: 'N/A',
              negativePrompt: ''
            }
          ]
        })
      } else if (system.includes('【本次目标模型】Seedance 2.0')) {
        content = JSON.stringify({
          shots: [
            { number: 1, videoPrompt: '测试镜头一的连续运动提示词', negativePrompt: '文字、水印' }
          ]
        })
      } else {
        content = JSON.stringify({
          shots: [
            {
              number: 1,
              materialMap: '- 图片1：林默，提供黑色短发与深灰制服；本镜作为人物参考。',
              overview: '林默在雾港码头从雾中走入，停在系缆桩前摸出一封信；写实电影风格。',
              timeline: '0s-2s：林默从浓雾中走入，湿地面反射钠灯橘光。\n2s-5s：他停在系缆桩前摸出信封，镜头极慢推近至中景。',
              continuity: '冷青灰主调，橘色点光，低饱和胶片质感，浅景深。',
              constraints: '不要字幕，不要任何文字、Logo、水印；避免多人、换脸、手部畸形。',
              negativePrompt: '文字、水印'
            },
            {
              number: 2,
              materialMap: '- 图片1：林默；本镜作为人物参考。',
              overview: '林默把信放进旧木箱，镜头固定。',
              timeline: '0s-3s：林默弯腰把信放进木箱。\n3s-7s：他松手后退，镜头保持固定。',
              continuity: '冷青灰主调，橘色点光，低饱和胶片质感。',
              constraints: '不要字幕，不要文字、水印。',
              negativePrompt: '换脸、抖动'
            }
          ]
        })
      }
    }
    else content = 'OK'
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify({
        id: 'mock',
        choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }]
      })
    )
  })
  const port = await listen(server)

  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), 'dawn-ark-test-'))
  const env = new EnvService(path.join(dir, '.env'))
  const store = new Store(dir)
  await store.load()
  env.write({
    apiKey: 'test-key',
    baseUrl: `http://127.0.0.1:${port}/api/v3`,
    chatModel: 'deepseek-test',
    imageModel: 'seedream-test',
    imageResolution: '2K',
    imageRatio: '16:9',
    imageWatermark: false,
    ffmpegPath: 'ffmpeg',
    cliPath: 'dreamina-canvas'
  })
  const ark = new ArkService(env, store)
  const project = await store.createProject({
    name: '测试项目',
    idea: '一个邮差把信送到只在涨潮时出现的图书馆。',
    style: '电影写实',
    ratio: '16:9',
    duration: 12,
    audience: '测试',
    brief: ''
  })

  const test = await ark.test()
  assert.equal(test.ok, true, 'Ark connection test should pass')
  const scripted = await ark.generateScript(project.id)
  assert.equal(scripted.script?.characters.length, 1)
  assert.equal(scripted.script?.scenes.length, 1)
  assert.ok(scripted.completedSteps.includes(1))

  const storyboarded = await ark.generateStoryboard(project.id)
  assert.equal(storyboarded.storyboard?.shots.length, 2)
  assert.equal(storyboarded.storyboard?.shots[0].sceneId, scripted.script?.scenes[0].id)
  assert.ok(storyboarded.completedSteps.includes(2))

  const character = storyboarded.script!.characters[0]
  const scene = storyboarded.script!.scenes[0]
  const [promptResult, scenePromptResult] = await Promise.all([
    ark.generateAssetPrompt(project.id, 'character', character.id),
    ark.generateAssetPrompt(project.id, 'scene', scene.id)
  ])
  assert.ok(promptResult.prompt.includes('电影感'))
  assert.ok(promptResult.prompt.includes('冷青色调'))
  assert.ok(!/cinematic/i.test(promptResult.prompt))
  assert.ok(promptResult.asset.kind === 'prompt')
  assert.ok(scenePromptResult.prompt.includes('电影感'))
  const afterConcurrentPrompts = store.get().projects.find((item) => item.id === project.id)
  assert.ok(afterConcurrentPrompts?.script?.characters[0].prompt)
  assert.ok(afterConcurrentPrompts?.script?.scenes[0].prompt, '并发写入不能覆盖另一个目标')

  const imageResult = await ark.generateImage({
    projectId: project.id,
    targetType: 'character',
    targetId: character.id,
    prompt: promptResult.prompt,
    ratio: '3:4',
    resolution: '2K'
  })
  assert.ok(fs.existsSync(imageResult.filePath))
  assert.equal(fs.readFileSync(imageResult.filePath).subarray(0, 4).toString('hex'), '89504e47')
  assert.equal(imageResult.project.script?.characters[0].status, 'image')
  assert.equal(imageResult.project.script?.scenes[0].prompt, scenePromptResult.prompt)

  await store.updateScriptTarget(project.id, 'character', character.id, {
    prompt: 'cinematic portrait, 85mm lens, soft side light'
  })
  const localized = await ark.localizeAssetPrompt(project.id, 'character', character.id)
  assert.equal(localized.prompt, '电影感角色定妆照，柔和侧光，浅景深，真实的皮肤质感')
  assert.ok(!/[A-Za-z]{2,}/.test(localized.prompt))
  assert.equal(localized.project.script?.characters[0].prompt, localized.prompt)
  const localizedAsset = store
    .get()
    .assets.find(
      (asset) =>
        asset.kind === 'prompt' &&
        asset.targetType === 'character' &&
        asset.targetId === character.id
    )
  assert.equal(localizedAsset?.prompt, localized.prompt)

  const prompted = await ark.generateVideoPrompts({ projectId: project.id })
  const promptedFirst = prompted.storyboard?.shots[0].videoPrompt || ''
  assert.ok(promptedFirst.includes('【素材对照】'))
  assert.ok(promptedFirst.includes('【镜头时间轴】'))
  assert.ok(promptedFirst.includes('【负向控制】'))
  assert.ok(promptedFirst.includes('\n'))
  assert.ok(!promptedFirst.includes('\\n'))
  assert.equal(prompted.storyboard?.shots[1].negativePrompt, '换脸、抖动')
  assert.ok(prompted.completedSteps.includes(4))

  const oneShot = await ark.generateVideoPrompt(project.id, prompted.storyboard!.shots[0].id)
  assert.ok(oneShot.prompt.includes('【一句话概述】'))
  assert.equal(oneShot.project.storyboard?.shots[0].videoPrompt, oneShot.prompt)

  await store.updateShot(project.id, prompted.storyboard!.shots[0].id, (shot) => {
    shot.characterIds = [character.id]
  })
  await store.updateProject(project.id, { promptModel: 'minimax-h3' })
  const h3Shot = await ark.generateVideoPrompt(project.id, prompted.storyboard!.shots[0].id)
  assert.ok(h3Shot.prompt.startsWith('subject_definitions:'))
  assert.ok(h3Shot.prompt.includes('[Shot 1]'))
  assert.ok(h3Shot.prompt.includes('non_diegetic_music:'))
  assert.equal(h3Shot.project.storyboard?.shots[0].negativePrompt, prompted.storyboard?.shots[0].negativePrompt)

  await store.updateProject(project.id, { promptModel: 'seedance-2.0' })
  const seedanceShot = await ark.generateVideoPrompt(project.id, prompted.storyboard!.shots[0].id)
  assert.equal(seedanceShot.prompt, '测试镜头一的连续运动提示词')
  assert.equal(seedanceShot.project.storyboard?.shots[0].negativePrompt, '文字、水印')

  const persisted = JSON.parse(await fsp.readFile(path.join(dir, 'dawn-data.json'), 'utf8'))
  assert.equal(persisted.projects[0].script.title, '潮汐来信')
  assert.equal(persisted.assets.length, 4)

  console.log(
    JSON.stringify(
      {
        ok: true,
        chatCalls: 11,
        imageRequests,
        characters: persisted.projects[0].script.characters.length,
        scenes: persisted.projects[0].script.scenes.length,
        shots: persisted.projects[0].storyboard.shots.length,
        assets: persisted.assets.length,
        imageFile: path.basename(imageResult.filePath)
      },
      null,
      2
    )
  )
  server.close()
  await fsp.rm(dir, { recursive: true, force: true })
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
