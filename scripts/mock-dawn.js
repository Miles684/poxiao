(() => {
  const enc = (s) => encodeURIComponent(s)
  const svg = (title, sub, a, b, c) =>
    'data:image/svg+xml;charset=utf-8,' +
    enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><radialGradient id="r" cx=".7" cy=".22" r=".65"><stop offset="0" stop-color="#ffe0ae" stop-opacity=".38"/><stop offset="1" stop-color="#ffe0ae" stop-opacity="0"/></radialGradient></defs><rect width="900" height="1200" fill="url(#g)"/><rect width="900" height="1200" fill="url(#r)"/><rect x="45" y="45" width="810" height="1110" fill="none" stroke="#f2e2c9" stroke-opacity=".22"/><ellipse cx="450" cy="580" rx="155" ry="220" fill="#0c161c" opacity=".74"/><circle cx="450" cy="375" r="105" fill="#0c161c" opacity=".8"/><path d="M175 975 Q450 760 725 975" fill="#0c161c" opacity=".55"/><text x="70" y="1080" fill="#f3eadb" font-family="Segoe UI,Arial" font-size="34" opacity=".8">${title}</text><text x="72" y="1122" fill="#f3eadb" font-family="Segoe UI,Arial" font-size="18" opacity=".42">${sub}</text></svg>`
    )
  const landscape = (title, sub, a, b, c) =>
    'data:image/svg+xml;charset=utf-8,' +
    enc(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="788" viewBox="0 0 1400 788"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><radialGradient id="r" cx=".68" cy=".34" r=".55"><stop offset="0" stop-color="#ffcd85" stop-opacity=".45"/><stop offset="1" stop-color="#ffcd85" stop-opacity="0"/></radialGradient></defs><rect width="1400" height="788" fill="url(#g)"/><rect width="1400" height="788" fill="url(#r)"/><path d="M0 610 Q240 540 420 620 T820 600 T1180 560 L1400 610 L1400 788 L0 788Z" fill="#0d171c" opacity=".52"/><path d="M0 690 Q300 600 560 690 T1050 660 L1400 700 L1400 788 L0 788Z" fill="#0a1317" opacity=".7"/><circle cx="970" cy="255" r="43" fill="#e4b070" opacity=".55"/><rect x="52" y="48" width="1296" height="692" fill="none" stroke="#f4e2c7" stroke-opacity=".18"/><text x="70" y="700" fill="#f4ead9" font-family="Segoe UI,Arial" font-size="34" opacity=".78">${title}</text><text x="72" y="738" fill="#f4ead9" font-family="Segoe UI,Arial" font-size="18" opacity=".4">${sub}</text></svg>`
    )

  const hero = svg('林默', 'CHARACTER PLATE / 01', '#3c4d50', '#25363b', '#131e23')
  const woman = svg('苏晚', 'CHARACTER PLATE / 02', '#6a4a3f', '#3e3031', '#181c20')
  const oldman = svg('守灯人', 'CHARACTER PLATE / 03', '#4a4e42', '#2e332e', '#161b18')
  const harbor = landscape('雾港', 'LOCATION PLATE / 01', '#29424b', '#1a2c34', '#0e171c')
  const station = landscape('废弃车站', 'LOCATION PLATE / 02', '#44352a', '#2d2925', '#151718')
  const lighthouse = landscape('旧灯塔', 'LOCATION PLATE / 03', '#374641', '#23322f', '#101918')

  const characters = [
    {
      id: 'chr_1', name: '林默', role: '失忆邮差 · 主角', gender: '男', age: '32岁',
      oneLine: '他送信，却找不到自己的地址。',
      description: '雾港唯一还在跑夜班的邮差，三年前的一场事故让他丢失了全部记忆。',
      personality: '沉默、克制、对细节有近乎偏执的敏感。',
      appearance: '深灰旧邮差制服，肩背磨白的帆布邮包，右手虎口有一道旧疤，短发被海雾打湿。',
      motivation: '找到信中那个“从未存在过的人”。',
      arc: '从寻找一个地址，到接受自己就是那封无法投递的信。',
      prompt: '电影感角色参考，三十岁出头的中国男性，磨损的炭灰色邮差制服，帆布邮袋，湿润短发，右手旧伤疤，全身，中性影棚背景，柔和方向光，低饱和青绿与暖灰色调，85毫米镜头，细腻胶片颗粒，无文字，无水印',
      imageAssetId: 'ast_chr_1', imagePath: hero, status: 'image'
    },
    {
      id: 'chr_2', name: '苏晚', role: '灯塔档案员 · 关键人物', gender: '女', age: '28岁',
      oneLine: '她保管着所有被海水打湿的名字。',
      description: '在旧灯塔整理港务档案，相信每一封无法投递的信都应该有一个归处。',
      personality: '冷静、敏锐、比表面更柔软。',
      appearance: '深绿高领毛衣，米色长风衣，低马尾，指尖常沾着旧纸灰，眼神有长时间待在暗处的清亮。',
      motivation: '替无名者留下证据。',
      arc: '从档案的旁观者，成为为林默作证的人。',
      prompt: '电影感角色参考，近三十岁的中国女性，深绿色高领毛衣，米色长风衣，低马尾，苍白的手，冷静审视的眼神，全身，中性暖灰影棚，柔和窗光，低饱和棕褐色调，85毫米镜头，无文字，无水印',
      imageAssetId: 'ast_chr_2', imagePath: woman, status: 'image'
    },
    {
      id: 'chr_3', name: '守灯人', role: '旧灯塔看守 · 见证者', gender: '男', age: '67岁',
      oneLine: '他记得所有船，却不愿提起那一夜。',
      description: '在灯塔守了四十年，知道雾港每一艘船的名字，也守着那一场事故的沉默。',
      personality: '寡言、固执、在提到海时流露温柔。',
      appearance: '深蓝旧呢外套，灰白胡茬，右手握黄铜手电，眉骨有一道风霜刻出的深纹。',
      motivation: '守住灯塔，也守住自己没能说出口的歉意。',
      arc: '从沉默的守门人，到交出最后一把钥匙。',
      prompt: '电影感角色参考，六十多岁的中国守灯人，藏青色羊毛大衣，灰色胡茬，黄铜手电筒，饱经风霜的脸，全身，中性深色影棚，冷月光，克制的表情，85毫米镜头，细腻颗粒，无文字，无水印',
      imageAssetId: 'ast_chr_3', imagePath: oldman, status: 'image'
    }
  ]

  const scenes = [
    {
      id: 'scn_1', name: '雾港码头', type: '外景', description: '凌晨四点的码头，雾把海与岸粘在一起。', time: '夜', atmosphere: '潮湿、安静、像世界被按下暂停。', location: '雾港三号泊位',
      prompt: '电影感环境参考，凌晨四点被雾笼罩的空港，湿润的混凝土码头，钠灯，层层雾气，远处货船剪影，青绿与琥珀色调，体积光，变形宽银幕，无人，无文字，无水印',
      imageAssetId: 'ast_scn_1', imagePath: harbor, status: 'image'
    },
    {
      id: 'scn_2', name: '废弃车站', type: '内景', description: '停运多年的候车厅，长椅与时刻表仍停在旧时间。', time: '夜', atmosphere: '荒废、幽暗、灰尘里留着人的痕迹。', location: '雾港旧站',
      prompt: '电影感室内场景参考，废弃火车站候车厅，旧木长椅，停摆的钟，冷月光中的尘埃，破损的时刻表，低饱和棕绿，广角，无人，无文字，无水印',
      imageAssetId: 'ast_scn_2', imagePath: station, status: 'image'
    },
    {
      id: 'scn_3', name: '旧灯塔', type: '内景', description: '螺旋楼梯与旧档案柜，海风从窗缝里灌进来。', time: '夜', atmosphere: '孤独、温暖、像被时间遗忘的庇护所。', location: '白塔角',
      prompt: '电影感室内参考，旧灯塔档案室，螺旋楼梯，木质档案柜，暖钨丝灯，海风穿过破裂的窗，尘埃颗粒，绿与琥珀色调，无人，无文字，无水印',
      imageAssetId: 'ast_scn_3', imagePath: lighthouse, status: 'image'
    }
  ]

  const scriptText = `1. 外景 · 雾港码头 · 夜

雾从海面推上来。码头空无一人，只有一盏钠灯在湿漉漉的水泥地上晕开。

林默背着邮包走过。他停在第三个系缆桩前，从口袋里摸出一封没有收件人的信。

林默（低声）
又是你。

信封上的邮戳是明天。他抬头，雾里没有船，只有远处的灯塔一明一灭。

2. 内景 · 旧站候车厅 · 夜

长椅一排排空着。苏晚坐在最里面，膝上摊着一本发黄的港务档案。

林默推门进来。门轴发出很长的一声响。

苏晚（不抬头）
你迟到了三年。

林默站住。她翻到某一页，推到他面前。照片上的人和他一模一样，名字却是另一个人。

3. 内景 · 旧灯塔 · 夜

守灯人把黄铜钥匙放进林默掌心。

守灯人
灯塔不记得船，只记得回来的人。

林默握紧钥匙。窗外，雾里终于出现一点船灯。

他拆开那封明天寄出的信。信纸上只有一句话：如果你读到这封信，说明你还在。

4. 外景 · 雾港码头 · 黎明

雾开始退。林默把信投进早已停用的邮筒，又把它拿出来，折好，放进胸口。

苏晚站在他身后，没有问他做了什么。

远处的灯塔熄灭。天光从海面上升起来，像一封终于抵达的回信。`

  const shots = [
    {
      id: 'shot_1', number: 1, title: '雾中抵达', sceneName: '雾港码头', sceneId: 'scn_1', shotSize: '大远景', cameraAngle: '俯拍', cameraMove: '缓慢下降', duration: 6,
      description: '凌晨四点的雾港，钠灯把湿地面照成一片橘色，林默从画面左侧进入，邮包在他身侧轻轻晃动。',
      action: '他从雾里走出，停在第三个系缆桩前，摸出那封信。', dialogue: '', sound: '海鸥远鸣、雾气中的水声', transition: '硬切',
      videoPrompt: '凌晨四点的雾港码头，大远景俯拍，湿漉漉的水泥地上铺着钠灯的橘色反光。林默穿深灰邮差制服、背旧帆布邮包，从画面左侧的浓雾中缓慢走入，脚步压着水声，停在第三根系缆桩前，从胸前口袋摸出一封没有收件人的信。镜头缓慢下降至中景，雾层在码头边缘翻动，远处灯塔一明一灭。冷青灰主调，橘色点光，写实电影质感，不要剪辑、不要字幕。',
      negativePrompt: '多人、换脸、手部畸形、文字、水印、过曝、卡通感、画面抖动', characterIds: ['chr_1'], sceneId: 'scn_1', referenceAssetIds: []
    },
    {
      id: 'shot_2', number: 2, title: '明天的邮戳', sceneName: '雾港码头', shotSize: '特写', cameraAngle: '平视', cameraMove: '极慢推近', duration: 4,
      description: '林默的手与信占据画面，邮戳上的日期清晰可见，海风把信封边角吹得微微发颤。',
      action: '他用拇指摩挲邮戳，抬头看向雾中的灯塔。', dialogue: '林默（低声）：又是你。', sound: '纸张摩擦声、远处汽笛', transition: '叠化',
      videoPrompt: '林默的双手特写，旧信封在潮湿海风里微微发颤，邮戳上“明天”的日期清晰可见。他的拇指缓慢摩挲过墨迹，镜头极慢推近，焦点从指尖落到邮戳，再抬起时看见他下颌线与喉结的轻微紧绷。背景是虚化的雾港和橘色灯斑。冷调克制，浅景深，胶片颗粒，不要文字叠加。',
      negativePrompt: '第二个人的手、文字水印、畸变、过亮、镜头跳切', characterIds: ['chr_1'], sceneId: 'scn_1', referenceAssetIds: []
    },
    {
      id: 'shot_3', number: 3, title: '空站台', sceneName: '废弃车站', sceneId: 'scn_2', shotSize: '全景', cameraAngle: '平视', cameraMove: '横移', duration: 7,
      description: '候车厅的长椅一排排伸向黑暗，苏晚坐在最里面，膝上摊着档案，月光从破窗落在她脚边。',
      action: '林默推门而入，门轴长响，苏晚没有抬头。', dialogue: '', sound: '门轴声、风穿过破窗', transition: '硬切',
      videoPrompt: '废弃车站候车厅，全景横移镜头：一排排空长椅伸向黑暗，月光从破窗落在苏晚脚边。她穿米色长风衣，低马尾，膝上摊着发黄的档案，安静坐在最里面。林默推门进来，门轴发出很长的一声响，她依旧没有抬头。镜头从门口缓慢横移向她，灰尘在光柱里悬浮。低饱和棕绿，安静压迫感。',
      negativePrompt: '明亮日光、人群、现代设备、文字、水印、换脸', characterIds: ['chr_1', 'chr_2'], sceneId: 'scn_2', referenceAssetIds: []
    },
    {
      id: 'shot_4', number: 4, title: '照片里的名字', sceneName: '废弃车站', shotSize: '中近景', cameraAngle: '斜侧', cameraMove: '固定', duration: 6,
      description: '苏晚把档案推过来，照片上的林默与眼前的人重合；林默的手停在桌沿，指节发白。',
      action: '苏晚翻到某一页，抬眼看林默。林默没有碰档案。', dialogue: '苏晚：你迟到了三年。', sound: '纸页翻动、远处海浪', transition: '硬切',
      videoPrompt: '中近景双人构图，斜侧机位固定。苏晚坐在长椅上，翻开发黄的港务档案，把其中一页推到林默面前。照片上是与林默一模一样的人，名字却是另一个人。林默站在桌沿前，手没有碰档案，指节缓慢收紧。苏晚抬眼看他，眼神冷静，嘴角没有笑。月光照亮纸页与两人的侧脸，背景深黑。',
      negativePrompt: '第三人、换脸、文字水印、夸张表情、手部扭曲、快切', characterIds: ['chr_1', 'chr_2'], sceneId: 'scn_2', referenceAssetIds: []
    },
    {
      id: 'shot_5', number: 5, title: '灯塔钥匙', sceneName: '旧灯塔', sceneId: 'scn_3', shotSize: '中景', cameraAngle: '平视', cameraMove: '手持跟拍', duration: 7,
      description: '守灯人把黄铜钥匙放进林默掌心，暖色台灯在旧档案柜上亮着，窗外雾里出现一点船灯。',
      action: '钥匙落下，林默握紧；守灯人转身走向楼梯。', dialogue: '守灯人：灯塔不记得船，只记得回来的人。', sound: '钥匙碰撞、海风、木楼梯回声', transition: '硬切',
      videoPrompt: '旧灯塔档案室，中景手持跟拍。守灯人穿深蓝旧呢外套，把一把黄铜钥匙放进林默掌心，钥匙落下时发出清脆的一声。暖色台灯照亮旧档案柜与两人的手，窗外雾里出现一点船灯。林默缓慢握紧钥匙，抬眼看向守灯人；老人没有多说，转身走向螺旋楼梯。镜头跟随他的背影轻微晃动，海风灌进窗缝。',
      negativePrompt: '明亮白光、现代室内、文字水印、多余人物、手指融合、镜头剧烈抖动', characterIds: ['chr_1', 'chr_3'], sceneId: 'scn_3', referenceAssetIds: []
    },
    {
      id: 'shot_6', number: 6, title: '第一封回信', sceneName: '雾港码头', sceneId: 'scn_1', shotSize: '远景', cameraAngle: '平视', cameraMove: '缓慢拉远', duration: 8,
      description: '黎明，雾退。林默把信折好放进胸口，苏晚站在他身后；灯塔熄灭，天光从海面升起。',
      action: '林默投信又取出，折好放入胸前。苏晚没有问。远处灯塔熄灭。', dialogue: '', sound: '海浪渐强、清晨鸟鸣', transition: '淡出',
      videoPrompt: '黎明前的雾港码头，远景平视，镜头缓慢拉远。雾正在退，海面露出灰蓝色的光。林默把信投进停用的邮筒，停顿片刻，又把它取出来，折好放进胸口。苏晚穿米色风衣站在他身后，没有问。远处灯塔的光熄灭，第一缕天光从海平线升起。人物保持安静，动作克制，画面逐渐变亮，像一封终于抵达的回信。',
      negativePrompt: '日出过曝、多人、文字水印、快速运镜、换脸、情绪夸张', characterIds: ['chr_1', 'chr_2'], sceneId: 'scn_1', referenceAssetIds: []
    }
  ]

  const fullProject = {
    id: 'prj_sample', name: '雾港来信', idea: '一名灯塔守夜人收到一封来自十年前的信，信中提到的人却从未存在过。',
    description: '', status: 'visual', currentStep: 1, completedSteps: [1, 2, 3, 4], ratio: '16:9', style: '东方诗意',
    promptModel: 'seedance-2.5',
    duration: 90, audience: '青年 / 影展观众', brief: '全片无旁白，保留海雾与留白，结尾不解释。',
    script: {
      title: '雾港来信', logline: '一名失忆的邮差，在雾港寻找一封写给自己的信。',
      synopsis: '雾港的夜班邮差林默丢失了三年的记忆，却不断收到一封邮戳日期为“明天”的信。灯塔档案员苏晚在旧档案中找到他的另一重身份，守灯人交出一把钥匙。黎明前，林默终于明白：那封信不是寄给某个地址，而是寄给还愿意活下去的自己。',
      genre: '作者电影 / 悬疑', tone: '潮湿、克制、温柔', theme: '记忆、抵达与自我原谅',
      visualStyle: '东方诗意写实，冷青灰海雾与钠灯橘色点光，低饱和胶片质感，大量留白与水面反光，镜头克制，环境声优先。',
      script: scriptText, characters, scenes, createdAt: '2026-11-16T08:10:00.000Z'
    },
    storyboard: { shots, totalDuration: 38, styleNote: '以海雾、潮湿反光与橘色点光贯穿全片；所有镜头保留大面积负空间，人物不直视镜头。', notes: '镜头 1、6 形成雾与光的呼应；对白最少化，让环境声承担情绪。', createdAt: '2026-11-16T08:20:00.000Z' },
    dreaminaResources: {}, videoSettings: { model: 'seedance_2.0_vip', mode: 'm2v', ratio: '16:9', resolution: '720p', duration: 5, promptLanguage: 'zh' },
    createdAt: '2026-11-16T07:50:00.000Z', updatedAt: '2026-11-16T09:05:00.000Z'
  }

  const draftProject = {
    id: 'prj_draft', name: '潮汐之后', idea: '一座会在涨潮时消失的图书馆。', description: '', status: 'draft', currentStep: 1,
    completedSteps: [], ratio: '9:16', style: '自然纪录', duration: 60, audience: '大众', brief: '',
    dreaminaResources: {}, videoSettings: { model: 'seedance_2.0_vip', mode: 'm2v', ratio: '9:16', resolution: '720p', duration: 5, promptLanguage: 'zh' },
    createdAt: '2026-11-14T12:00:00.000Z', updatedAt: '2026-11-14T12:00:00.000Z'
  }

  const completedProject = {
    id: 'prj_completed', name: '北纬三十度', idea: '一条穿过三种气候的公路。', description: '', status: 'completed', currentStep: 5,
    completedSteps: [1, 2, 3, 4, 5], ratio: '21:9', style: '复古胶片', duration: 120, audience: '旅行品牌', brief: '',
    dreaminaResources: {}, videoSettings: { model: 'seedance_2.0_vip', mode: 'm2v', ratio: '21:9', resolution: '720p', duration: 5, promptLanguage: 'zh' },
    createdAt: '2026-11-03T09:00:00.000Z', updatedAt: '2026-11-10T18:30:00.000Z'
  }

  const categories = [
    { id: 'cat_character', name: '角色参考', color: '#C45632', createdAt: '2026-11-01T00:00:00.000Z' },
    { id: 'cat_scene', name: '场景参考', color: '#45636B', createdAt: '2026-11-01T00:00:00.000Z' },
    { id: 'cat_storyboard', name: '分镜画面', color: '#8C744A', createdAt: '2026-11-01T00:00:00.000Z' },
    { id: 'cat_video', name: '分镜视频', color: '#334155', createdAt: '2026-11-01T00:00:00.000Z' },
    { id: 'cat_prompt', name: '提示词', color: '#74608A', createdAt: '2026-11-01T00:00:00.000Z' }
  ]

  const assets = [
    { id: 'ast_chr_1', projectId: 'prj_sample', categoryId: 'cat_character', name: '林默 · 角色参考', kind: 'character', prompt: characters[0].prompt, filePath: hero, source: 'ark', targetType: 'character', targetId: 'chr_1', createdAt: '2026-11-16T08:40:00.000Z', updatedAt: '2026-11-16T08:40:00.000Z' },
    { id: 'ast_chr_2', projectId: 'prj_sample', categoryId: 'cat_character', name: '苏晚 · 角色参考', kind: 'character', prompt: characters[1].prompt, filePath: woman, source: 'ark', targetType: 'character', targetId: 'chr_2', createdAt: '2026-11-16T08:41:00.000Z', updatedAt: '2026-11-16T08:41:00.000Z' },
    { id: 'ast_chr_3', projectId: 'prj_sample', categoryId: 'cat_character', name: '守灯人 · 角色参考', kind: 'character', prompt: characters[2].prompt, filePath: oldman, source: 'ark', targetType: 'character', targetId: 'chr_3', createdAt: '2026-11-16T08:42:00.000Z', updatedAt: '2026-11-16T08:42:00.000Z' },
    { id: 'ast_scn_1', projectId: 'prj_sample', categoryId: 'cat_scene', name: '雾港码头 · 场景参考', kind: 'scene', prompt: scenes[0].prompt, filePath: harbor, source: 'ark', targetType: 'scene', targetId: 'scn_1', createdAt: '2026-11-16T08:45:00.000Z', updatedAt: '2026-11-16T08:45:00.000Z' },
    { id: 'ast_scn_2', projectId: 'prj_sample', categoryId: 'cat_scene', name: '废弃车站 · 场景参考', kind: 'scene', prompt: scenes[1].prompt, filePath: station, source: 'ark', targetType: 'scene', targetId: 'scn_2', createdAt: '2026-11-16T08:46:00.000Z', updatedAt: '2026-11-16T08:46:00.000Z' },
    { id: 'ast_scn_3', projectId: 'prj_sample', categoryId: 'cat_scene', name: '旧灯塔 · 场景参考', kind: 'scene', prompt: scenes[2].prompt, filePath: lighthouse, source: 'ark', targetType: 'scene', targetId: 'scn_3', createdAt: '2026-11-16T08:47:00.000Z', updatedAt: '2026-11-16T08:47:00.000Z' },
    { id: 'ast_prompt_1', projectId: 'prj_sample', categoryId: 'cat_prompt', name: '雾港来信 · 分镜视频提示词', kind: 'prompt', prompt: shots.map((s) => `镜头 ${s.number} · ${s.title}\n${s.videoPrompt}`).join('\n\n'), source: 'ark', targetType: 'project', targetId: 'prj_sample', createdAt: '2026-11-16T09:00:00.000Z', updatedAt: '2026-11-16T09:00:00.000Z' }
  ]

  const materials = [
    { id: 'mat_1', name: '海雾参考', kind: 'image', filePath: harbor, mime: 'image/svg+xml', size: 104857, createdAt: '2026-11-12T10:00:00.000Z', updatedAt: '2026-11-12T10:00:00.000Z' },
    { id: 'mat_2', name: '东方电影光比', kind: 'prompt', prompt: '低饱和冷青与钠灯橘的对比，高光克制，保留大面积暗部，人物始终处于环境光里而不是舞台光里。', createdAt: '2026-11-12T11:00:00.000Z', updatedAt: '2026-11-12T11:00:00.000Z' },
    { id: 'mat_3', name: '雨声与远处海鸥', kind: 'prompt', prompt: '环境声设计：细雨落在铁皮棚顶，远处理想化的海鸥单声，不要音乐铺底。', createdAt: '2026-11-13T09:30:00.000Z', updatedAt: '2026-11-13T09:30:00.000Z' }
  ]

  const settings = {
    ark: { baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', chatModel: 'deepseek-v4-1-flash-261017', imageModel: 'doubao-seedream-5-0-flash-260915', imageResolution: '2K', imageRatio: '16:9', imageWatermark: false, hasApiKey: true, apiKeyMasked: 'ark-••••••••7c2f' },
    dreamina: { cliPath: 'dreamina-canvas', videoModel: 'seedance_2.0_vip', videoRatio: '16:9', videoResolution: '720p', videoDuration: 5, ffmpegPath: 'ffmpeg' },
    lastProjectId: 'prj_sample'
  }

  const models = [
    { model: 'seedance_2.0_vip', displayName: '即梦 Seedance 2.0 VIP', modes: [
      { name: 'm2v', ratio: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'], resolution: ['720p'], durationMin: 4, durationMax: 15, referencesMin: 1, referencesMax: 9 },
      { name: 't2v', ratio: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'], resolution: ['720p'], durationMin: 4, durationMax: 15, referencesMin: 0, referencesMax: 0 }
    ] },
    { model: 'seedance_2.0_fast_vip', displayName: '即梦 Seedance 2.0 Fast VIP', modes: [
      { name: 'm2v', ratio: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'], resolution: ['720p'], durationMin: 4, durationMax: 15, referencesMin: 1, referencesMax: 9 },
      { name: 't2v', ratio: ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'], resolution: ['720p'], durationMin: 4, durationMax: 15, referencesMin: 0, referencesMax: 0 }
    ] }
  ]

  const mockState = {
    projects: [fullProject, draftProject, completedProject],
    assets,
    categories,
    materials,
    settings
  }

  const clone = (value) => JSON.parse(JSON.stringify(value))
  const noop = async () => undefined
  const mockPrompt = (model, shot) => {
    if (model === 'minimax-h3') {
      return [
        'subject_definitions:',
        '<Subject 1> is the postman in <Picture 1>, with short black hair, a dark-grey postal uniform, and a worn canvas mailbag.',
        '',
        'summary:',
        `[reference generation] ${shot.title}: the postman enters the foggy harbor and stops at a mooring bollard.`,
        '',
        'retention_analysis:',
        '<Subject 1> (appears in [Shot 1]): fully_preserved - the facial features, uniform, and mailbag are retained.',
        '',
        'detailed_description:',
        `[Shot 1] A realistic cinematic shot in cool blue-grey fog with warm sodium highlights. <Subject 1> walks out of the fog, stops at a bollard, and takes out an envelope. The camera pushes in slowly and settles on a medium shot.`,
        '',
        'overall_soundscape:',
        'Gentle waves, a distant ship horn, and soft footsteps on wet concrete.',
        '',
        'non_diegetic_music:',
        'N/A'
      ].join('\\n')
    }
    if (model === 'seedance-2.0') {
      return '将图片1中的黑色短发、深灰邮差制服、右手旧疤定义为林默。林默从雾港码头的左侧走入，停在系缆桩前，右手缓慢摸出一封信。冷青灰主调，钠灯橘色点光，固定机位极慢推近至中景。画面中只有林默一个人，不要生成文字、字幕、Logo、水印。'
    }
    return [
      '【素材对照】',
      '- 图片1：林默，提供黑色短发、深灰邮差制服与旧帆布邮包；本镜作为唯一人物参考。',
      '- 图片2：雾港码头，提供湿地面、钠灯与雾层；本镜作为环境与光线参考。',
      '',
      '【一句话概述】',
      `${shot.title}：林默从雾中走入，在系缆桩前摸出一封没有收件人的信；写实电影风格，低机位缓慢推近。`,
      '',
      '【镜头时间轴】',
      `0s-2s：大远景，林默从左侧浓雾中走入，湿地面反射橘色光斑。`,
      `2s-${shot.duration}s：他停在系缆桩前，摸出信封；镜头推近至中景，焦点落到手部。`,
      '',
      '【贯穿设定】',
      '冷青灰主调，橘色点光，低饱和胶片质感，浅景深；环境声为海浪、汽笛和纸张摩擦。',
      '',
      '【负向控制】',
      '不要字幕，不要任何文字、Logo、水印；避免多人、换脸、手部畸形、画面抖动。'
    ].join('\\n')
  }

  window.dawn = {
    bootstrap: async () => ({ state: clone(mockState), paths: { dataDir: 'D:\\破晓\\data', libraryDir: 'D:\\破晓\\data\\library', envPath: 'D:\\破晓\\.env', projectRoot: 'D:\\破晓' }, appVersion: '1.0.0', platform: 'win32' }),
    createProject: async (input) => ({ ...draftProject, id: 'prj_new', name: input.name, idea: input.idea }),
    updateProject: async (id, patch) => {
      const project = mockState.projects.find((item) => item.id === id)
      const next = { ...project, ...patch, id, updatedAt: new Date().toISOString() }
      mockState.projects = mockState.projects.map((item) => (item.id === id ? next : item))
      return clone(next)
    },
    updateShotPrompt: async () => clone(mockState.projects[0]),
    updateShotAssets: async () => clone(mockState.projects[0]),
    deleteProject: async () => clone(mockState),
    addPromptAsset: async (input) => ({ id: 'ast_prompt_new', projectId: input.projectId, categoryId: input.categoryId || 'cat_prompt', name: input.name, kind: 'prompt', prompt: input.prompt, source: 'manual', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }),
    updateAsset: async (id, patch) => ({ ...assets.find((item) => item.id === id), ...patch, updatedAt: new Date().toISOString() }),
    deleteAsset: async () => clone(mockState),
    addCategory: async (name, color) => ({ id: 'cat_new', name, color, createdAt: new Date().toISOString() }),
    deleteCategory: async () => clone(mockState),
    importMaterials: async () => ({ imported: [], state: clone(mockState) }),
    addPromptMaterial: async (name, prompt) => ({ id: 'mat_new', name, kind: 'prompt', prompt, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }),
    updateMaterial: async (id, patch) => ({ ...materials.find((item) => item.id === id), ...patch, updatedAt: new Date().toISOString() }),
    deleteMaterial: async () => clone(mockState),
    saveArk: async () => ({ settings: clone(settings), envPath: 'D:\\破晓\\.env' }),
    testArk: async () => ({ ok: true, message: '火山方舟连接正常', latencyMs: 380 }),
    saveDreamina: async () => clone(settings),
    openEnv: noop,
    openPath: noop,
    openDataDir: noop,
    pickFiles: async () => [],
    generateScript: async () => clone(mockState.projects[0]),
    generateStoryboard: async () => clone(mockState.projects[0]),
    saveAssetPrompt: async () => clone(mockState.projects[0]),
    localizeAssetPrompt: async () => ({ project: clone(mockState.projects[0]), prompt: '电影感角色定妆照，柔和侧光，浅景深，真实的皮肤质感' }),
    generateAssetPrompt: async () => ({ project: clone(mockState.projects[0]), prompt: '电影感角色定妆照，柔和侧光，浅景深，真实的皮肤质感', asset: clone(assets[0]) }),
    generateVideoPrompts: async () => {
      const project = clone(mockState.projects[0])
      const model = project.promptModel || 'seedance-2.5'
      project.storyboard.shots = project.storyboard.shots.map((shot) => ({
        ...shot,
        videoPrompt: mockPrompt(model, shot)
      }))
      project.updatedAt = new Date().toISOString()
      mockState.projects[0] = project
      return clone(project)
    },
    generateVideoPrompt: async (_projectId, shotId) => {
      const project = clone(mockState.projects[0])
      const model = project.promptModel || 'seedance-2.5'
      const shot = project.storyboard.shots.find((item) => item.id === shotId) || project.storyboard.shots[0]
      shot.videoPrompt = mockPrompt(model, shot)
      project.updatedAt = new Date().toISOString()
      mockState.projects[0] = project
      return { project: clone(project), prompt: shot.videoPrompt }
    },
    generateImage: async () => ({ project: clone(mockState.projects[0]), asset: clone(assets[0]), filePath: hero }),
    dreaminaStatus: async () => ({ installed: true, loggedIn: true, version: '1.3.0', account: { displayName: '大肥鱼', availableCredits: '1280', isVip: true, vipLevel: 'VIP 3' } }),
    dreaminaLogin: async () => ({ status: 'logged_in', loggedIn: true }),
    dreaminaWaitLogin: async () => ({ status: 'logged_in', loggedIn: true }),
    dreaminaModels: async () => clone(models),
    prepareVideo: async () => ({ project: clone(mockState.projects[0]), shotId: shots[0].id, nodeId: 'node_sample', quote: 120, preview: shots[0].videoPrompt }),
    startVideo: async () => ({ project: clone(mockState.projects[0]), shotId: shots[0].id, state: 'accepted' }),
    pollVideo: async () => ({ project: clone(mockState.projects[0]), shotId: shots[0].id, state: 'running' }),
    compose: async () => ({ project: clone(mockState.projects[0]), filePath: 'D:\\破晓\\final.mp4', asset: clone(assets[0]) }),
    revealAsset: noop,
    fileUrl: (path) => path,
    minimize: noop,
    toggleMaximize: async () => false,
    close: noop,
    isMaximized: async () => false,
    onMaximized: () => () => undefined
  }
})()
