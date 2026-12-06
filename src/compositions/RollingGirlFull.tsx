import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { z } from 'zod';
import { ColorBloomReveal, type ColorStepEvent } from '../components/ColorBloomReveal';
import { InfiniteSlope } from '../components/InfiniteSlope';
import { IntroHilltopScene } from '../components/IntroHilltopScene';
import { KineticLyrics } from '../components/KineticLyrics';
import {
  OutroPlaceholderColor,
  OutroPlaceholderLineart,
} from '../components/OutroPlaceholderArt';
import { PaperTexture } from '../components/PaperTexture';
import { RollingGirlSprite } from '../components/RollingGirlSprite';
import { RoughCutHud } from '../components/RoughCutHud';
import {
  SceneTransitionOverlay,
  type SceneTransitionItem,
} from '../components/SceneTransitionOverlay';
import { VirtualCamera } from '../components/VirtualCamera';
import { WindAnimatedImage } from '../components/WindAnimatedImage';
import {
  getActiveAct,
  getActiveLyricCue,
  getCurrentBeat,
  getEventByType,
  getEventsByType,
  integrateDeceleratedDistance,
  quantizeFrame,
} from '../lib/timeline';
import type { LyricExitStyle, LyricLayoutKey } from '../lib/lyrics';
import {
  integrateWindTravel,
  type WindSpeedSegment,
} from '../lib/wind';
import { resolveSlopeStage } from '../lib/stage';
import { PALETTE } from '../theme/palette';
import { timelineSchema } from './OutroScene';

export const rollingGirlFullSchema = z.object({
  timeline: timelineSchema,
  audioSrc: z.string().optional(),
  hilltopAssetSrc: z.string().optional(),
  hilltopFramePaths: z.array(z.string()).optional(),
  verse1GazeSrc: z.string().optional(),
  verse1GazeFramePaths: z.array(z.string()).optional(),
  verse1CoverSrc: z.string().optional(),
  verse1CoverFramePaths: z.array(z.string()).optional(),
  chorusCloseupAssetSrc: z.string().optional(),
  chorusCloseupFramePaths: z.array(z.string()).optional(),
  question2CloseupSrc: z.string().optional(),
  question2CloseupFramePaths: z.array(z.string()).optional(),
  decelStopSrc: z.string().optional(),
  climaxColorSrc: z.string().optional(),
  climaxLineartSrc: z.string().optional(),
  climaxSubjectMaskSrc: z.string().optional(),
  rollIntroPaths: z.array(z.string()).optional(),
  rollLoopPaths: z.array(z.string()).optional(),
  rollDizzyPaths: z.array(z.string()).optional(),
  rollWildPaths: z.array(z.string()).optional(),
  rollExhaustedPaths: z.array(z.string()).optional(),
  rollOutroPaths: z.array(z.string()).optional(),
  originX: z.number().min(0).max(1),
  originY: z.number().min(0).max(1),
  showHud: z.boolean(),
  showSubtitles: z.boolean(),
  lyricFontPreset: z.enum(['yozai', 'kuaile', 'wenkai', 'brush']).optional(),
});

export type RollingGirlFullProps = z.infer<typeof rollingGirlFullSchema>;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

const INTRO_WIND_SEGMENTS: WindSpeedSegment[] = [
  { startSec: 0, speed: 0.55 },
  { startSec: 6.0, speed: 1.05 },
  { startSec: 9.85, speed: 2.35 },
  { startSec: 29.7, speed: 2.0 },
];

const SCENE_TRANSITIONS: SceneTransitionItem[] = [
  { timeSec: 29.7, durationSec: 0.34, style: 'paper-flash', angleDeg: 16 },
  { timeSec: 44.4, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 51.8, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 59.1, durationSec: 0.42, style: 'paper-flash', angleDeg: 16 },
  { timeSec: 88.5, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 92.0, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 157.65, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 161.0, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 177.55, durationSec: 0.55, style: 'soft-dissolve', angleDeg: 0 },
];

export const RollingGirlFull: React.FC<RollingGirlFullProps> = ({
  timeline,
  audioSrc,
  hilltopAssetSrc,
  hilltopFramePaths,
  verse1GazeSrc,
  verse1GazeFramePaths,
  verse1CoverSrc,
  verse1CoverFramePaths,
  chorusCloseupAssetSrc,
  chorusCloseupFramePaths,
  question2CloseupSrc,
  question2CloseupFramePaths,
  decelStopSrc,
  climaxColorSrc,
  climaxLineartSrc,
  climaxSubjectMaskSrc,
  rollIntroPaths,
  rollLoopPaths,
  rollDizzyPaths,
  rollWildPaths,
  rollExhaustedPaths,
  rollOutroPaths,
  originX,
  originY,
  showHud,
  showSubtitles,
  lyricFontPreset = 'yozai',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  // 关键幕次边界（与 timeline.json acts 及 lyricCues 对齐）
  const BASS_BUILD_SEC = 6.0;
  const DRUMS_ENTER_SEC = 9.85;
  const VERSE1_ENTRY_SEC = 29.7;
  const VERSE1_CLOSEUP_START_SEC = 44.4;
  const VERSE1_CLOSEUP_END_SEC = 51.8;
  const ROLL_START_SEC = 59.1;
  const CHORUS_STRIP_SEC = 108.35;
  const DECEL_START_SEC = 167.2;
  const ROLL_LAND_SEC = 175.85;
  const OUTRO_SEC = 177.55;
  const HAND_REACH_END_SEC = 178.45;

  // 1. 重音响应：短促反色（0.12s）、冲击微震（0.28s）、失稳错位（0.35s）
  let invertActive = false;
  let shakeIntensity = 0;
  let glitchOffsetPx = 0;

  for (const acc of timeline.accents) {
    const age = sec - acc.timeSec;
    if (age < 0) continue;
    if (acc.type === 'invert' && age < 0.12) {
      invertActive = true;
      shakeIntensity = Math.max(shakeIntensity, acc.strength * 0.75);
    } else if (acc.type === 'impact' && age < 0.28) {
      shakeIntensity = Math.max(
        shakeIntensity,
        acc.strength * (1 - age / 0.28),
      );
    } else if (acc.type === 'glitch' && age < 0.35) {
      glitchOffsetPx = Math.sin(sec * 95) * 14 * acc.strength;
    }
  }

  // 2. 问答过场与主歌专属情绪画面窗口（彻底解除对 chorus_closeup 的重复复用）
  const inVerse1Gaze =
    Boolean(verse1GazeSrc) &&
    sec >= VERSE1_ENTRY_SEC &&
    sec < VERSE1_CLOSEUP_START_SEC;
  const inVerse1Cover =
    Boolean(verse1CoverSrc) &&
    sec >= VERSE1_CLOSEUP_START_SEC &&
    sec < VERSE1_CLOSEUP_END_SEC;
  const inQuestion1 = sec >= 88.5 && sec < 92.0;
  const inQuestion2 = sec >= 157.65 && sec < 161.0;
  const inQuestionWindow = inQuestion1 || inQuestion2;
  const activeQuestionSrc = inQuestion2
    ? question2CloseupSrc ?? chorusCloseupAssetSrc
    : chorusCloseupAssetSrc;
  const activeQuestionFrames =
    inQuestion2 && question2CloseupSrc
      ? question2CloseupFramePaths
      : chorusCloseupFramePaths;

  // 鼓点节拍呼吸脉冲（9.85s 鼓点进场后到 167.2s 减速前生效）
  const currentBeat = getCurrentBeat(timeline, sec);
  let beatPulse = 0;
  if (
    sec >= DRUMS_ENTER_SEC &&
    sec < DECEL_START_SEC &&
    currentBeat &&
    currentBeat.beat === 1
  ) {
    const beatAge = sec - currentBeat.timeSec;
    if (beatAge >= 0 && beatAge < 0.16) {
      beatPulse = Math.pow(1 - beatAge / 0.16, 1.5);
    }
  }

  // 前奏与主歌连续风速积分及风势强度
  const introWindTravelSec = integrateWindTravel(sec, INTRO_WIND_SEGMENTS);
  let introWindIntensity = 0.7;
  if (sec >= DRUMS_ENTER_SEC) {
    introWindIntensity = 1.85;
  } else if (sec >= BASS_BUILD_SEC) {
    introWindIntensity = 1.1;
  }
  const introHorizonOpacity =
    sec >= VERSE1_ENTRY_SEC
      ? clamp01((sec - VERSE1_ENTRY_SEC) / 1.2)
      : 0;
  const introVignetteStrength =
    sec >= DRUMS_ENTER_SEC
      ? clamp01((sec - DRUMS_ENTER_SEC) / 0.8)
      : 0;

  // 3. 镜头缩放、锚点与转场倾角：
  //    - 0..9.85s 静风悬崖远景（1.00 -> 1.04）
  //    - 9.85..29.7s 鼓点狂风远景（1.04 -> 1.11）
  //    - 29.7..44.4s 第一句歌词进场：切镜推近为迎风背影中近景（1.44 -> 1.56）+ 微倾
  //    - 44.4..51.8s 主歌情绪推进：首次切入风动泪眼特写（1.02 -> 1.09）
  //    - 51.8..59.1s 切回悬崖并加速倾倒蓄势（1.12 -> 1.24, rotate 3.5 -> 14.5°）
  //    - 问答特写平滑缓推（1.0 -> 1.05）
  //    - 尾声极轻缓推（1.0 -> 1.03）
  let cameraZoom = 1.0;
  let cameraRotateDeg = 0;
  let cameraOriginX = 0.5;
  let cameraOriginY = 0.5;

  if (sec < DRUMS_ENTER_SEC) {
    cameraZoom = interpolate(sec, [0, DRUMS_ENTER_SEC], [1.0, 1.04], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  } else if (sec < VERSE1_ENTRY_SEC) {
    cameraZoom = interpolate(
      sec,
      [DRUMS_ENTER_SEC, VERSE1_ENTRY_SEC],
      [1.04, 1.11],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );
  } else if (sec < VERSE1_CLOSEUP_START_SEC) {
    if (inVerse1Gaze) {
      cameraZoom = interpolate(
        sec,
        [VERSE1_ENTRY_SEC, VERSE1_CLOSEUP_START_SEC],
        [1.0, 1.08],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
      );
    } else {
      cameraZoom = interpolate(
        sec,
        [VERSE1_ENTRY_SEC, VERSE1_CLOSEUP_START_SEC],
        [1.36, 1.46],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
      );
      cameraRotateDeg = interpolate(
        sec,
        [VERSE1_ENTRY_SEC, VERSE1_CLOSEUP_START_SEC],
        [0, 2.8],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
      );
      cameraOriginX = 0.22;
      cameraOriginY = 0.12;
    }
  } else if (inVerse1Cover) {
    cameraZoom = interpolate(
      sec,
      [VERSE1_CLOSEUP_START_SEC, VERSE1_CLOSEUP_END_SEC],
      [1.02, 1.09],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );
  } else if (sec < ROLL_START_SEC) {
    cameraZoom = interpolate(
      sec,
      [VERSE1_CLOSEUP_START_SEC, ROLL_START_SEC],
      [1.12, 1.24],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );
    cameraRotateDeg = interpolate(
      sec,
      [VERSE1_CLOSEUP_START_SEC, 58.0, ROLL_START_SEC],
      [3.5, 5.5, 14.5],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );
    cameraOriginX = 0.25;
    cameraOriginY = 0.5;
  } else if (inQuestion1) {
    cameraZoom = activeQuestionSrc
      ? interpolate(sec, [88.5, 92.0], [1.0, 1.05], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1.12;
  } else if (inQuestion2) {
    cameraZoom = activeQuestionSrc
      ? interpolate(sec, [157.65, 161.0], [1.0, 1.05], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1.12;
  } else if (sec >= OUTRO_SEC) {
    cameraZoom = interpolate(
      sec,
      [OUTRO_SEC, timeline.meta.durationSec],
      [1.0, 1.03],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );
    cameraOriginX = originX;
    cameraOriginY = originY;
  }

  if (beatPulse > 0 && sec < DECEL_START_SEC) {
    cameraZoom += beatPulse * 0.011;
  }

  // 4. 斜坡与翻滚确定性积分（167.2s–176.1s 平滑减速，绝不倒退）
  const slopeProgressPx = integrateDeceleratedDistance(
    sec,
    ROLL_START_SEC,
    DECEL_START_SEC,
    ROLL_LAND_SEC,
    620,
    0,
  );

  // 四阶段递进舞台与姿势匹配（1初滚 -> 2晕头 -> 3纯线狼狈 -> 4极限惯性 -> 5减速）
  const slopeStageInfo = resolveSlopeStage(sec);
  let activeRollPaths = rollLoopPaths;
  if (slopeStageInfo.stage === 2) {
    activeRollPaths =
      rollDizzyPaths && rollDizzyPaths.length > 0
        ? rollDizzyPaths
        : rollLoopPaths;
  } else if (slopeStageInfo.stage === 3) {
    activeRollPaths =
      rollWildPaths && rollWildPaths.length > 0 ? rollWildPaths : rollLoopPaths;
  } else if (slopeStageInfo.stage === 4) {
    activeRollPaths =
      rollExhaustedPaths && rollExhaustedPaths.length > 0
        ? rollExhaustedPaths
        : rollWildPaths && rollWildPaths.length > 0
          ? rollWildPaths
          : rollLoopPaths;
  }

  const loopPoseCount = activeRollPaths?.length ?? 8;
  const cyclesPerSec = 1.625;
  const baseStepsPerSec = cyclesPerSec * loopPoseCount;
  // 减速至 177.8s 保持最低 25% 转速，避免 174–175.8s 最后几帧卡成幻灯片
  const integratedRollStep = integrateDeceleratedDistance(
    sec,
    ROLL_START_SEC,
    DECEL_START_SEC,
    177.8,
    baseStepsPerSec,
    baseStepsPerSec * 0.25,
  );
  // 175.45s–175.90s 平滑交叉溶解衔接 decel_stop.png
  const decelStopOpacity = decelStopSrc
    ? clamp01((sec - (ROLL_LAND_SEC - 0.4)) / 0.45)
    : sec >= ROLL_LAND_SEC
      ? 1
      : 0;
  const rollingLayerOpacity = decelStopSrc ? 1 - decelStopOpacity : 1;

  // 5. 角色坡面贴合定位 + 中后段狼狈颠簸弹跳与失控微晃
  const slopeAngleDeg = 16;
  const spriteSize = 440;
  const theta = (slopeAngleDeg * Math.PI) / 180;
  const dx = 860 - 960;
  const dy = 660 - 540;
  const surfaceX = 960 + dx * Math.cos(theta) - dy * Math.sin(theta);
  const surfaceY = 540 + dx * Math.sin(theta) + dy * Math.cos(theta);
  const normalOffset = activeRollPaths ? spriteSize * 0.41 : spriteSize * 0.46;

  // 狼狈度随进度递增：108.35s 轻微颠簸，147.75s 后失控弹跳加剧，167.2s 后迅速收敛
  let wildFactor = 0;
  if (sec >= CHORUS_STRIP_SEC && sec < DECEL_START_SEC) {
    wildFactor = sec >= 147.75 ? 1.0 : 0.55;
  } else if (sec >= DECEL_START_SEC && sec < ROLL_LAND_SEC) {
    wildFactor =
      0.55 * clamp01(1 - (sec - DECEL_START_SEC) / (ROLL_LAND_SEC - DECEL_START_SEC));
  }

  const bounceWave = Math.abs(Math.sin(sec * 7.8));
  const bounceHeightPx =
    wildFactor > 0 ? Math.pow(bounceWave, 3) * 32 * wildFactor : 0;
  const wildWobbleDeg =
    wildFactor > 0 ? Math.sin(sec * 11.4) * 7.5 * wildFactor : 0;

  const totalNormalOffset = normalOffset + bounceHeightPx;
  const spriteLeft = Math.round(
    surfaceX + totalNormalOffset * Math.sin(theta) - spriteSize / 2,
  );
  const spriteTop = Math.round(
    surfaceY - totalNormalOffset * Math.cos(theta) - spriteSize / 2,
  );

  // 磕坡尘埃微粒（仅在翻滚颠簸落地瞬间沿斜坡后上方溅起）
  const dustParticles =
    wildFactor > 0 && sec >= ROLL_START_SEC && sec < ROLL_LAND_SEC
      ? Array.from({ length: 6 }, (_, i) => {
          const cycle = (sec * 2.6 + i * 0.17) % 1;
          const distBack = 40 + cycle * 260;
          const lift = Math.sin(cycle * Math.PI) * (28 + (i % 3) * 14);
          const px = surfaceX - distBack * Math.cos(theta) + lift * Math.sin(theta);
          const py = surfaceY - distBack * Math.sin(theta) - lift * Math.cos(theta);
          const r = (4 + (i % 3) * 2.5) * (1 - cycle * 0.5);
          return {
            px,
            py,
            r,
            opacity: (1 - cycle) * 0.36 * wildFactor,
            idx: i,
          };
        })
      : [];

  // 6. 远处碰不到的星光预埋（收小在右上角 24% 范围内，且停下前收淡归零，留待触碰再铺开）
  const preStopFade =
    sec >= 172.0 ? clamp01(1 - (sec - 172.0) / 3.6) : 1;
  const distantGlowOpacity =
    (sec < CHORUS_STRIP_SEC
      ? 0
      : sec < 158.65
        ? clamp01((sec - CHORUS_STRIP_SEC) / 2.0) * 0.14
        : 0.14 + clamp01((sec - 158.65) / 1.5) * 0.12) * preStopFade;

  // 7. 尾声分部位染色参数
  const colorSteps: ColorStepEvent[] = getEventsByType(timeline, 'colorStep')
    .filter((ev) => Boolean(ev.part))
    .map((ev) => ({
      timeSec: ev.timeSec,
      part: ev.part!,
      durationSec: ev.durationSec,
      label: ev.label,
    }));
  const skyStep = colorSteps.find((s) => s.part === 'sky');
  const skyFade =
    skyStep && sec >= skyStep.timeSec
      ? clamp01((sec - skyStep.timeSec) / (skyStep.durationSec ?? 0.45))
      : 0;

  const usingCustomClimax = Boolean(climaxColorSrc && climaxLineartSrc);
  const outroLineartOpacity = usingCustomClimax
    ? 1 - 0.55 * skyFade
    : 1;

  // 片尾柔和淡入暖纸白收尾（188.5s–190.037s）
  const endFadeOpacity =
    sec >= 188.5
      ? clamp01((sec - 188.5) / Math.max(0.2, timeline.meta.durationSec - 188.5))
      : 0;

  // 字幕分场景动态避让与退场风格，以及 HUD 查询
  let sceneLayout: LyricLayoutKey = 'bottom-center';
  let lyricExitStyle: LyricExitStyle = 'fade-stop';
  if (inVerse1Cover || inQuestionWindow) {
    sceneLayout = 'bottom-left';
    lyricExitStyle = 'breeze';
  } else if (sec < ROLL_START_SEC) {
    sceneLayout = 'right-center';
    lyricExitStyle = 'breeze';
  } else if (sec >= ROLL_START_SEC && sec < DECEL_START_SEC) {
    sceneLayout = 'top-right';
    lyricExitStyle = 'roll-slope';
  } else {
    sceneLayout = 'bottom-center';
    lyricExitStyle = 'fade-stop';
  }
  const hudBeat = showHud ? currentBeat : undefined;
  const currentAct = showHud ? getActiveAct(timeline, sec) : undefined;
  const { current: currentCue, next: nextCue } = showHud
    ? getActiveLyricCue(timeline, sec)
    : {};

  let activeColorStep:
    | { index: number; total: number; label: string; timeSec: number }
    | undefined;
  if (showHud && sec >= OUTRO_SEC && colorSteps.length > 0) {
    let lastIdx = -1;
    for (let i = 0; i < colorSteps.length; i++) {
      if (sec >= colorSteps[i].timeSec) lastIdx = i;
      else break;
    }
    if (lastIdx >= 0) {
      const s = colorSteps[lastIdx];
      activeColorStep = {
        index: lastIdx + 1,
        total: colorSteps.length,
        label: s.label ?? s.part,
        timeSec: s.timeSec,
      };
    }
  }

  const stopEvent = getEventByType(timeline, 'characterStop');
  const handEvent = getEventByType(timeline, 'handEnter');
  const bloomEvent = getEventByType(timeline, 'colorBloom');

  // 176.10s–177.15s 缓冲落地帧索引
  const landingFrameIdx =
    rollOutroPaths && rollOutroPaths.length > 0
      ? Math.min(
          rollOutroPaths.length - 1,
          Math.floor((sec - ROLL_LAND_SEC) / 0.52),
        )
      : 0;

  const steppedOutroFrame = quantizeFrame(frame, fps, 12);

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.paper }}>
      {audioSrc && <Audio src={staticFile(audioSrc)} />}

      <VirtualCamera
        frame={frame}
        fps={fps}
        zoom={cameraZoom}
        rotateDeg={cameraRotateDeg}
        shakeIntensity={shakeIntensity}
        invertActive={invertActive}
        originX={cameraOriginX}
        originY={cameraOriginY}
      >
        <PaperTexture />

        {/* 幕次 1 & 2前半：山顶背影迎风拂动 → 鼓点狂风 → 主歌专属镜头/推近 → 倾倒蓄势 */}
        {sec < ROLL_START_SEC && (
          inVerse1Cover && verse1CoverSrc ? (
            <WindAnimatedImage
              src={verse1CoverSrc}
              framePaths={verse1CoverFramePaths}
              frame={frame}
              fps={fps}
              rhythmMode="gust"
              cycleFps={5.5}
              pingPong={true}
              restingFloorIndex={0}
              windTravelSec={introWindTravelSec}
              windIntensity={1.55}
              beatPulse={beatPulse}
              particleStyle="sparks"
              particleCount={10}
              streakIntensity={0.34}
              glitchOffsetPx={glitchOffsetPx}
            />
          ) : inVerse1Gaze && verse1GazeSrc ? (
            <WindAnimatedImage
              src={verse1GazeSrc}
              frame={frame}
              fps={fps}
              subtleHairSway={true}
              windTravelSec={introWindTravelSec}
              windIntensity={1.15}
              beatPulse={beatPulse}
              particleStyle="leaves"
              particleCount={8}
              streakIntensity={0.22}
              glitchOffsetPx={glitchOffsetPx}
            />
          ) : (
            <IntroHilltopScene
              sec={sec}
              frame={frame}
              fps={fps}
              accents={timeline.accents}
              hilltopAssetSrc={hilltopAssetSrc}
              hilltopFramePaths={hilltopFramePaths}
              glitchOffsetPx={glitchOffsetPx}
              windTravelSec={introWindTravelSec}
              windIntensity={introWindIntensity}
              beatPulse={beatPulse}
              extraGustTimesSec={[DRUMS_ENTER_SEC]}
              showHorizonHint={sec >= VERSE1_ENTRY_SEC}
              horizonHintOpacity={introHorizonOpacity}
              vignetteStrength={introVignetteStrength}
            />
          )
        )}

        {/* 幕次 2后半、3、4：斜坡无限翻滚 → 纯线剥离 + 狼狈颠簸 → 减速停下 */}
        {sec >= ROLL_START_SEC && sec < OUTRO_SEC && (
          <AbsoluteFill>
            {/* 远处碰不到的淡青/星夜微光预埋 */}
            {distantGlowOpacity > 0 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: distantGlowOpacity,
                  background: `radial-gradient(circle at 88% 18%, ${PALETTE.amberGold} 0%, ${PALETTE.teal} 10%, rgba(242,239,233,0) 24%)`,
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* 问答特写或减速停下专属正比图淡入完成时隐藏斜坡与电线杆 */}
            {!(inQuestionWindow && activeQuestionSrc) &&
              !(decelStopSrc && decelStopOpacity >= 0.99) && (
                <div style={{ opacity: decelStopSrc ? 1 - decelStopOpacity : 1 }}>
                  <InfiniteSlope
                    progressPx={slopeProgressPx}
                    slopeAngleDeg={slopeAngleDeg}
                    mode={sec < CHORUS_STRIP_SEC ? 'bw-solid' : 'lineart-only'}
                    intensity={sec >= DECEL_START_SEC ? 0.35 : 0.85}
                    sec={sec}
                    beatPulse={beatPulse}
                  />
                </div>
              )}

            {/* 问答风动情绪特写插帧 */}
            {inQuestionWindow && activeQuestionSrc ? (
              <WindAnimatedImage
                src={activeQuestionSrc}
                framePaths={activeQuestionFrames}
                frame={frame}
                fps={fps}
                rhythmMode="gust"
                cycleFps={5.5}
                pingPong={true}
                restingFloorIndex={0}
                particleStyle="sparks"
                particleCount={6}
                streakIntensity={0.18}
              />
            ) : (
              <>
                {rollingLayerOpacity > 0.01 && (
                  sec >= ROLL_LAND_SEC &&
                  !decelStopSrc &&
                  rollOutroPaths &&
                  rollOutroPaths.length > 0 ? (
                    <div
                      style={{
                        position: 'absolute',
                        left: spriteLeft,
                        top: spriteTop,
                        width: spriteSize,
                        height: spriteSize,
                      }}
                    >
                      <Img
                        src={staticFile(rollOutroPaths[landingFrameIdx])}
                        style={{
                          width: spriteSize,
                          height: spriteSize,
                          objectFit: 'contain',
                          mixBlendMode: 'normal',
                          transform: `rotate(${slopeAngleDeg}deg)`,
                          display: 'block',
                        }}
                      />
                    </div>
                  ) : (
                    <div style={{ opacity: rollingLayerOpacity }}>
                      <div
                        style={{
                          position: 'absolute',
                          left: spriteLeft,
                          top: spriteTop,
                        }}
                      >
                        <RollingGirlSprite
                          frame={frame}
                          fps={fps}
                          rollFps={12}
                          cyclesPerSec={cyclesPerSec}
                          introSpritePaths={rollIntroPaths}
                          spritePaths={activeRollPaths}
                          mode={sec < CHORUS_STRIP_SEC ? 'bw-solid' : 'lineart-only'}
                          showAfterimage={sec < DECEL_START_SEC}
                          afterimageCount={slopeStageInfo.stage === 4 ? 2 : 1}
                          showFrameIndex={false}
                          slopeAngleDeg={slopeAngleDeg + wildWobbleDeg}
                          externalStep={integratedRollStep}
                          size={spriteSize}
                        />
                      </div>

                      {/* 磕坡尘埃微粒 */}
                      {dustParticles.map((d) => (
                        <div
                          key={d.idx}
                          style={{
                            position: 'absolute',
                            left: d.px - d.r,
                            top: d.py - d.r,
                            width: d.r * 2,
                            height: d.r * 2,
                            borderRadius: '50%',
                            backgroundColor: PALETTE.charcoal,
                            opacity: d.opacity,
                            pointerEvents: 'none',
                          }}
                        />
                      ))}
                    </div>
                  )
                )}

                {decelStopSrc && decelStopOpacity > 0.01 && (
                  <Img
                    src={staticFile(decelStopSrc)}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: 1920,
                      height: 1080,
                      objectFit: 'cover',
                      mixBlendMode: 'multiply',
                      opacity: decelStopOpacity,
                      display: 'block',
                    }}
                  />
                )}
              </>
            )}
          </AbsoluteFill>
        )}

        {/* 幕次 5：尾声停下、伸手、按歌词音节分部位变彩 */}
        {sec >= OUTRO_SEC && (
          <ColorBloomReveal
            colorLayer={
              usingCustomClimax ? (
                <Img
                  src={staticFile(climaxColorSrc!)}
                  style={{
                    width: 1920,
                    height: 1080,
                    objectFit: 'cover',
                    display: 'block',
                  }}
                />
              ) : (
                <OutroPlaceholderColor
                  settleProgress={1}
                  handEnterProgress={1}
                  steppedFrame={steppedOutroFrame}
                  originX={originX}
                  originY={originY}
                />
              )
            }
            lineartLayer={
              usingCustomClimax ? (
                sec < HAND_REACH_END_SEC ? (
                  (() => {
                    const reachT = clamp01(
                      (sec - OUTRO_SEC) /
                        Math.max(0.1, HAND_REACH_END_SEC - OUTRO_SEC),
                    );
                    const reachEase = 1 - Math.pow(1 - reachT, 2.4);
                    const handDx = (1 - reachEase) * 260;
                    const handDy = (1 - reachEase) * -140;
                    const handOpacity = clamp01(reachT * 2.2);
                    // 用严格互补的 L 型 clipPath 切出右上角画外之手，零重叠残影、零草坡错位
                    const girlClipPath =
                      'polygon(0% 0%, 72.2% 0%, 72.2% 48%, 100% 48%, 100% 100%, 0% 100%)';
                    const handClipPath =
                      'polygon(72.2% 0%, 100% 0%, 100% 48%, 72.2% 48%)';
                    return (
                      <div
                        style={{
                          position: 'relative',
                          width: 1920,
                          height: 1080,
                        }}
                      >
                        <Img
                          src={staticFile(climaxLineartSrc!)}
                          style={{
                            position: 'absolute',
                            inset: 0,
                            width: 1920,
                            height: 1080,
                            objectFit: 'cover',
                            clipPath: girlClipPath,
                            display: 'block',
                          }}
                        />
                        <Img
                          src={staticFile(climaxLineartSrc!)}
                          style={{
                            position: 'absolute',
                            inset: 0,
                            width: 1920,
                            height: 1080,
                            objectFit: 'cover',
                            clipPath: handClipPath,
                            opacity: handOpacity,
                            transform: `translate(${handDx.toFixed(1)}px, ${handDy.toFixed(1)}px)`,
                            display: 'block',
                          }}
                        />
                      </div>
                    );
                  })()
                ) : (
                  <Img
                    src={staticFile(climaxLineartSrc!)}
                    style={{
                      width: 1920,
                      height: 1080,
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                )
              ) : (
                <OutroPlaceholderLineart
                  settleProgress={1}
                  handEnterProgress={1}
                  steppedFrame={steppedOutroFrame}
                  originX={originX}
                  originY={originY}
                />
              )
            }
            progress={clamp01((sec - OUTRO_SEC) / 7.45)}
            revealMode={
              usingCustomClimax && climaxSubjectMaskSrc ? 'segmented' : 'radial'
            }
            subjectMaskSrc={climaxSubjectMaskSrc}
            colorSteps={colorSteps.length > 0 ? colorSteps : undefined}
            currentSec={sec}
            originX={originX}
            originY={originY}
            lineartBlendMode="multiply"
            lineartOpacity={outroLineartOpacity}
          />
        )}
      </VirtualCamera>

      {/* 幕间丝滑笔触/柔光转场遮罩 */}
      <SceneTransitionOverlay sec={sec} transitions={SCENE_TRANSITIONS} />

      {/* 片尾柔和暖纸白淡出 */}
      {endFadeOpacity > 0 && (
        <AbsoluteFill
          style={{
            backgroundColor: PALETTE.paper,
            opacity: endFadeOpacity,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* 字幕与调试 HUD */}
      {showSubtitles && (
        <KineticLyrics
          lyrics={timeline.lyrics}
          sec={sec}
          sceneLayout={sceneLayout}
          exitStyle={lyricExitStyle}
          slopeAngleDeg={slopeAngleDeg}
          handwritingPreset={lyricFontPreset}
          inverted={invertActive}
        />
      )}

      {showHud && (
        <RoughCutHud
          absoluteSec={sec}
          frame={frame}
          clipStartSec={0}
          beat={hudBeat}
          act={currentAct}
          currentCue={currentCue}
          nextCue={nextCue}
          timingSummary={{
            characterStopSec: stopEvent?.timeSec ?? OUTRO_SEC,
            handEnterSec: handEvent?.timeSec ?? 178.35,
            colorBloomStartSec: bloomEvent?.timeSec ?? 177.35,
            colorBloomDurationSec: bloomEvent?.durationSec ?? 7.45,
            fromTimelineEvents: Boolean(stopEvent && handEvent && bloomEvent),
          }}
          activeColorStep={activeColorStep}
          usingCustomAssets={usingCustomClimax}
        />
      )}
    </AbsoluteFill>
  );
};
