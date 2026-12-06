# XunLysRollingGirlMv

《Rolling Girl（ローリンガール）》非官方同人 PV 制作工程，基于 **React + TypeScript + Remotion** 构建。全片以「黑白实景 → 纯线剥离 → 触碰点彩」为视觉主线：镜头、斜坡视差舞台、手书遮罩与逐字字幕按 **60 fps** 流畅演算，角色动画则刻意保留 **12 fps 手书抽帧质感**。

---

## 核心特性

- **五幕完整编排（`RollingGirlFull`）**：
  - **前奏与第一段主歌**：山顶迎风背影（多帧阵风呼吸节奏，联动钢琴重音与鼓点强拍）→ 第一句歌词切入局部发尾 60fps 柔动侧颜 → 主歌捂耳情绪转折 → 悬崖倾倒蓄势起滚。
  - **四阶段递进式斜坡舞台（`InfiniteSlope` + `RollingGirlSprite`）**：沿 `16°` 斜坡连续积分推进，随音乐段落平滑解锁远景城市剪影、旋转星轨刻度圆环、坡面声波频谱、手书透视网格与套准十字、漂浮星芒碎片，以及高潮双重残影。
  - **问答情绪插帧**：两次副歌问答切入风动特写（自动隐藏斜坡防止背景透穿）。
  - **减速停下与尾声染色（`ColorBloomReveal`）**：连续无倒退减速撑地喘息 → 空半拍 → 画外之手单独伸入 → 触碰亮指尖暖金星光 → 按歌词音节分部位点彩 → 暮色晚霞全图绽放。
- **动态避让手写双语字幕（`KineticLyrics`）**：
  - 支持离线加载 SIL OFL 开源手写字体（日文 `Yomogi` + 中文 `Yozai` / `ZCOOL KuaiLe` / `LXGW WenKai` 兜底，缺失时静默回退系统字体）。
  - 随画面构图自动避让落位，阅读期间水平静止并逐字轻跳；读完后仅旧句沿 `16°` 斜坡翻滚出屏（密集唱段自动降级淡出，尾声停滚原地淡出，严格零叠字）。
- **开源/隐私隔离设计**：公开代码绝不静态 `import` 本地音频、原画、字体或完整歌词时间轴；所有本地素材均通过 `staticFile(...)` 在 `calculateMetadata` 中按需 `HEAD` 探测加载，缺失时自动回退到公开示例 [timeline.example.json](public/data/timeline.example.json) 与内置矢量占位图形。

---

## 工程结构

```text
src/
  Root.tsx                        # 注册 OutroDemo / OutroRoughCut / RollingLoopPreview / RollingGirlFull
  theme/palette.ts                # 暖纸底 #F2EFE9、墨黑 #141414、炭灰 #5A5A5A 与点彩色彩定义
  types/timeline.ts               # 时间轴、节拍、重音、双语字幕与音节事件类型
  lib/
    timeline.ts                   # 帧率换算、手书量化、平滑减速积分与时间轴校验
    wind.ts                       # 非均匀阵风呼吸调度与分段风速连续积分
    lyrics.ts                     # 分场景字幕避让、读完滚走状态机与逐字弹性跳动
    stage.ts                      # 四阶段斜坡舞台权重与声波频谱计算
    fonts.ts                      # 离线手写字体按需加载与 Remotion delayRender 同步
  components/                     # PaperTexture / VirtualCamera / InfiniteSlope / RollingGirlSprite /
                                  # WindAnimatedImage / IntroHilltopScene / ColorBloomReveal /
                                  # KineticLyrics / SceneTransitionOverlay / RoughCutHud
  compositions/                   # OutroScene / RollingLoopScene / RollingGirlFull
scripts/
  slice_roll_sheet.py             # 翻滚分镜网格切分、去草坪与外部透明实心暖纸 RGBA 抠底工具
  extract_lineart.py              # 同源彩图与白底铅笔线稿提取工具
  build_climax_masks.py           # 尾声前景人物与伸手灰度遮罩生成工具
docs/
  rhythm-and-cues.md              # 195 BPM 实测节奏说明与分镜段落参考
  rhythm-reference.json           # 节拍格与段落参考数据
public/
  data/timeline.example.json      # 公开 10 秒虚构示例时间轴
  audio/                          # （本地忽略）工作音轨 rolling_girl.wav
  assets/                         # （本地忽略）角色与分镜素材
  fonts/                          # （本地忽略）离线手写字体包
  data/timeline.json              # （本地忽略）完整本地工程时间轴与字幕
```

---

## 快速开始

### 1. 安装依赖与校验
```bash
npm install
npm run typecheck
npm test
```

### 2. 启动 Remotion Studio 实时预览
```bash
npm run dev
```

### 3. 命令行渲染示例
```bash
# 渲染 10 秒公开示例尾声预览
npm run render:demo:preview

# 渲染全片预览（需本地已就位 public/data/timeline.json 与素材）
npm run render:full:preview
```

---

## 作品与授权说明

- 参考曲目：《ローリンガール》（词曲：wowaka，原唱：初音未来）。
- 本项目仅公开代码、制作文档、节拍参考与可自由分发的占位组件，**不包含**原曲音频、完整原词、同人原画资产或正式成片。使用本项目二次创作或投稿前，请自行核实所用音乐、角色设定及歌词的使用许可，并按平台要求标注相关声明。
