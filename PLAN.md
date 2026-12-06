# 《Rolling Gemini (Rolling Girl)》全局制作计划与全历程记录

> 本文件记录本项目的全局创作定位、从立项到终版发布的完整推进顺序（「先做什么 → 再做了什么 → 最终收官」），以及核心工程与版权隔离约定。

## 1. 项目定位与技术规格

- **作品名称**：《Rolling Gemini (Rolling Girl)》——中国社区 Gemini 拟人化同人手绘 PV（致敬 wowaka《ローリンガール》）。
- **核心视觉主线**：`黑白手绘素描（压抑宽银幕） → 纯线剥离与失控加速 → 减速撑地喘息 → 指尖相触瞬间破框解放为紫粉星夜晚霞全彩`。
- **制作模式**：零 AE/PR，纯代码视频编排（React + TypeScript + Remotion，由 Gemini Neon + Hydrogen 协助编写）+ AI 辅助分镜原画与序列帧（GPT Image 2.6）。
- **成片规格**：`1920×1080`、16:9、`60 fps`、H.264 MP4（全长约 `190.037s`）；手绘角色有效动作约 `12 fps`，镜头运镜、斜坡视差、字幕与水彩遮罩按 `60 fps` 驱动。
- **色彩基调**：暖纸白 `#F2EFE9`、墨黑 `#141414`、炭灰 `#5A5A5A`；中后段点缀淡青 `#39C5BB` 与星芒暖金；尾声破框融入紫粉暮色晚霞与星夜。

---

## 2. 全局推进顺序（先做什么 → 再做了什么 → 最终收官）

### 阶段 1：立项、节奏建标与隐私隔离（先行打底）
1. **建立脱敏与版权隔离边界**：在 `.gitignore` 中严格屏蔽版权音源（`public/audio/`）、工作原画与序列帧（`public/assets/`）、离线字体（`public/fonts/`）、本地完整时间轴（`public/data/timeline.json`）及渲染输出（`out/`），公开仓库只保留编排代码与 10 秒虚构示例 `public/data/timeline.example.json`。
2. **确立音频与节拍基准**：以本地工作音轨（195 BPM，190.037s）为唯一真相，沉淀 [节奏与分镜参考](docs/rhythm-and-cues.md) 与 [rhythm-reference.json](docs/rhythm-reference.json)，将 13 处幕次/问答边界与鼓点网格解耦记录。

### 阶段 2：尾声灰模先行 → 验证核心叙事（先啃最难的一幕）
1. **独立实现 `OutroScene` 尾声合成**：先不铺全曲，优先验证 `02:47.2–03:10.037` 的核心动作顺序——**主动撑地停住 → 停顿喘息 → 画外之手伸入 → 指尖星光亮起 → 水彩渗色扩散**。
2. **多段合成搭建**：在尾声叙事成立后，依次实现 `RollingLoopScene`（斜坡无限视差与 12fps 翻滚循环）与全曲主合成 `RollingGirlFull`。

### 阶段 3：全曲视觉骨架与差异化分镜（打破静态与素材复用）
1. **消除重复素材与壁纸感**：为前奏悬崖、主歌侧脸/泪眼特写、两轮问答特写、减速跪趴、尾声全彩线稿分配各自独立的原画与风动序列，避免复用同一套特写。
2. **引入动态物理与背景层次**：
   - 将多帧摆动过大的单帧改为 60fps 局部互补遮罩微动（`WindAnimatedImage`），并为静帧加入呼吸起伏与空气粒子；
   - 为 `InfiniteSlope` 叠加 5 阶段背景递进（排线黑坡、旋转星轨刻度、声波频谱短柱、透视草稿网格、漂浮星芒碎片与前景剪影）。

### 阶段 4：画面硬伤修复（透明穿透、旋转露边与减速卡顿）
1. **修复人物透明穿透**：将翻滚序列帧改用 `normal` 模式（白底纯线稿段用 `multiply`）并清理边缘杂边，解决黑坡上透过人物看见电线杆的问题。
2. **解决镜头旋转露边**：将 `PaperTexture` 与 `IntroHilltopScene` 的边缘暗角层扩展至 `2760×1720`（`left: -420, top: -320`），彻底消除 `14.5°` 倾倒运镜时右上角出现的斜边色差。
3. **修复翻滚减速末段卡死**：将 `integratedRollStep` 末段转速保持在基础转速的 `34%` 以上，延续 `rollExhaustedPaths` 并在 `175.20s–175.85s` 平滑交叉溶解衔接 `decel_stop.png`。

### 阶段 5：双语字幕重构与音频对齐（阅读优先、零跳位）
1. **停用等间距假弹跳**：在 `src/lib/lyrics.ts` 与 `KineticLyrics.tsx` 中关闭缺少真实打点时的均分逐字弹跳，默认整句静态阅读；仅保留显式 `charTimesSec` 的单句特例接口。
2. **音频包络对轴与留白**：基于本地 WAV 的 Mid-Side 人声能量分布对齐全曲日文原文与简体中文翻译，修正错位段、消除重复抢答，并在 `00:49.55–00:59.11` 与 `01:38.25–01:48.30` 纯音乐间奏彻底留白；末次问答拆条并让终句于右下天空区原地淡出，保留 `03:08.30` 无字全彩。
3. **条目级锁位与小屏描边**：字幕锚点改由条目自身 `layout` 或 `startSec` 一次性锁定，避免跨镜跳位；使用 `WebkitTextStroke` + `paintOrder: 'stroke fill'` 提升 360–480px 小屏在发丝、草坡与晚霞背景上的对比度。

### 阶段 6：渲染提速与观众视角体验升级（从“完整”到“震撼”）
1. **纹理平铺性能重构**：将 `PaperTexture.tsx` 从全画布实时 SVG `feTurbulence` 重构为 `256×256` Data URI 静态纹理块平铺缓存，配合 Windows Chrome `--gl=angle` GPU 加速显著缩短导出耗时。
2. **落实观众评审优化**：移除悬崖突兀静态虚线改用飘落碎石；编排全曲分段动态机位打破 2 分钟同机位疲劳；加强 `00:10`、`01:38`、`02:22` 强拍震动与短促反色；补充黑坡排线与白底高度层次、足底接触投影与幕间转场。
3. **接入剧场版五件套演出**（`CinematicEffects.tsx`）：
   - `IntroTitleCard`：开场 `Rolling Gemini / ローリンガール (Rolling Girl)` 极简手绘片名；
   - `CinematicLetterbox`：全片宽银幕黑边在 `02:58.65` 触碰瞬间破框退散；
   - `ImpactWordOverlay`：三次副歌重拍 4–6 帧背景大字闪念冲击；
   - `MangaSpeedLinesOverlay`：副歌 2 最高潮 12fps 集中线+轻色散并在切入问答特写瞬间骤然归零；
   - `TouchShockwaveAndBloom`：指尖触碰金色双环冲击波、全彩后暖暮胶片光晕与由紧转松的尾声呼吸运镜。

### 阶段 7：终版导出、封面包装与工作流沉淀（收官）
1. **1080p 终版与封面输出**：以 `1920×1080` 60fps 导出最终成片，并基于半素描半星夜晚霞触碰插画排版 1080p B 站封面图。
2. **仓库与工程收尾**：修正全局与历史提交邮箱以便正确关联 GitHub Contributors，完善 `README.md` 与 `PLAN.md`。
3. **沉淀通用技能**：将全流程踩坑经验、WAV 音频分析脚本与时间轴校验脚本沉淀为可复用的通用 `remotion-mv-production` Skill，供后续 MV 项目直接复用。

---

## 3. 当前项目代码结构

```text
src/
  index.ts                  # Remotion 注册入口
  Root.tsx                  # 合成注册与本地可选素材探测
  components/
    CinematicEffects.tsx    # 片名、宽银幕破框、闪念大字、集中线、触碰冲击波
    ColorBloomReveal.tsx    # 触点水彩扩散染色遮罩
    InfiniteSlope.tsx       # 5 阶段视差斜坡、黑坡排线与动态线
    IntroHilltopScene.tsx   # 开场山顶悬崖与飘落碎石蓄力
    KineticLyrics.tsx       # 水平静态阅读、小屏薄描边、沿坡滚走/原地淡出双语字幕
    OutroPlaceholderArt.tsx # 尾声线稿/彩稿几何占位兜底
    PaperTexture.tsx        # 256×256 静态平铺纸纹 + 旋转安全边距暗角
    RollingGirlSprite.tsx   # 12fps 翻滚序列帧与残影拖尾
    RoughCutHud.tsx         # 灰模调试 HUD
    SceneTransitionOverlay.tsx # 幕间闪白、斜切擦拭与交叉叠化转场
    VirtualCamera.tsx       # 镜头推拉、倾倒旋转、强拍震动与反色
    WindAnimatedImage.tsx   # 非均匀阵风切帧、局部微动、呼吸起伏与粒子
  compositions/
    OutroScene.tsx          # 独立尾声灰模/验收合成
    RollingLoopScene.tsx    # 独立翻滚循环预览合成
    RollingGirlFull.tsx     # 全曲主合成（190.037s @ 60fps）
  lib/                      # 时间轴校验、字幕解析、风动、舞台递进与单元测试
  theme/                    # 纸墨与星夜配色板
  types/                    # TypeScript 类型定义
docs/
  rhythm-and-cues.md        # 195 BPM 节奏与分镜参考
  rhythm-reference.json     # 节拍网格参考数据
public/
  data/timeline.example.json # 公开脱敏 10 秒示例时间轴
```

---

## 4. 数据与隐私隔离约定

- **时间轴基准**：全片所有事件与字幕统一采用全曲绝对秒数（`clipOffsetSec = 0`，`OutroScene` 灰模可设 `clipOffsetSec = 167.2`），音频对齐使用 `@remotion/media` 或 Remotion `Audio` 的统一起始帧换算。
- **版权与隐私红线**：不把原曲音频、原画/序列帧、离线字体及完整歌词/译文写入或提交到公开 Git 仓库；投稿时按平台规范标注原曲词曲作者（wowaka）与 AI 辅助声明。
