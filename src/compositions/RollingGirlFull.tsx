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
import {
  CinematicLetterbox,
  ImpactWordOverlay,
  IntroTitleCard,
  MangaSpeedLinesOverlay,
  TouchShockwaveAndBloom,
} from '../components/CinematicEffects';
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

// 翻滚高潮提速积分段（保证单调不倒退，平缓段为 0，高潮扫弦/副歌提速）
const SLOPE_BOOST_SEGMENTS: WindSpeedSegment[] = [
  { startSec: 0, speed: 0 },
  { startSec: 78.95 - 59.1, speed: 0.65 },
  { startSec: 88.5 - 59.1, speed: 0 },
  { startSec: 98.0 - 59.1, speed: 0.85 },
  { startSec: 108.35 - 59.1, speed: 0.15 },
  { startSec: 142.8 - 59.1, speed: 1.0 },
  { startSec: 157.65 - 59.1, speed: 0.15 },
  { startSec: 167.2 - 59.1, speed: 0 },
];

const SCENE_TRANSITIONS: SceneTransitionItem[] = [
  { timeSec: 9.85, durationSec: 0.24, style: 'paper-flash', angleDeg: -4 },
  { timeSec: 29.7, durationSec: 0.42, style: 'paper-flash', angleDeg: 16 },
  { timeSec: 44.4, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 51.8, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 59.1, durationSec: 0.45, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 88.5, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 92.0, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 108.35, durationSec: 0.36, style: 'paper-flash', angleDeg: 16 },
  { timeSec: 157.65, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 161.0, durationSec: 0.36, style: 'slope-wipe', angleDeg: 16 },
  { timeSec: 177.55, durationSec: 0.68, style: 'soft-dissolve', angleDeg: 0 },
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

  // 高能爆发点反馈：00:10 摇滚炸开、01:38-01:47 尾奏扫弦、02:22-02:37 副歌2最高潮
  if (sec >= DRUMS_ENTER_SEC && sec < DRUMS_ENTER_SEC + 0.5) {
    const burstAge = sec - DRUMS_ENTER_SEC;
    shakeIntensity = Math.max(shakeIntensity, 0.82 * (1 - burstAge / 0.5));
  }
  const inHighEnergyRock =
    (sec >= 98.0 && sec < CHORUS_STRIP_SEC) || (sec >= 142.8 && sec < 157.65);
  if (inHighEnergyRock && beatPulse > 0) {
    shakeIntensity = Math.max(shakeIntensity, beatPulse * 0.58);
    if (
      currentBeat &&
      currentBeat.bar % 4 === 1 &&
      sec - currentBeat.timeSec < 0.045
    ) {
      invertActive = true;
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
  } else if (sec >= ROLL_START_SEC && sec < OUTRO_SEC) {
    // 打破近 2 分钟同机位死锁：按音乐段落编排景别推拉与轻微倾角摇晃
    cameraOriginX = 0.45;
    cameraOriginY = 0.56;
    if (sec < 78.95) {
      cameraZoom = interpolate(sec, [ROLL_START_SEC, 78.95], [1.0, 1.12], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      cameraRotateDeg = Math.sin(sec * 2.4) * 1.1;
    } else if (sec < 88.5) {
      cameraZoom = interpolate(sec, [78.95, 88.5], [1.16, 1.24], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      cameraRotateDeg = Math.sin(sec * 3.8) * 2.2;
    } else if (sec < CHORUS_STRIP_SEC) {
      cameraZoom = interpolate(sec, [92.0, CHORUS_STRIP_SEC], [1.08, 1.22], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      cameraRotateDeg = Math.sin(sec * 4.4) * 2.6;
    } else if (sec < 142.8) {
      cameraZoom = interpolate(sec, [CHORUS_STRIP_SEC, 142.8], [1.0, 1.16], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      cameraRotateDeg = Math.sin(sec * 3.2) * 1.8;
    } else if (sec < 157.65) {
      cameraZoom = interpolate(sec, [142.8, 157.65], [1.2, 1.32], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      cameraRotateDeg = Math.sin(sec * 5.2) * 3.2;
    } else if (sec < DECEL_START_SEC) {
      cameraZoom = interpolate(sec, [161.0, DECEL_START_SEC], [1.18, 1.26], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      cameraRotateDeg = Math.sin(sec * 4.2) * 2.4;
    } else {
      cameraZoom = interpolate(sec, [DECEL_START_SEC, ROLL_LAND_SEC], [1.22, 1.02], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      const decelWobble = clamp01(1 - (sec - DECEL_START_SEC) / 4.0);
      cameraRotateDeg = Math.sin(sec * 2.6) * 1.4 * decelWobble;
    }
  } else if (sec >= OUTRO_SEC) {
    // 尾声由紧转松呼吸运镜：触碰前微微逼近（1.0 -> 1.045），触碰全彩铺开后缓缓拉远舒展（1.045 -> 1.00）
    cameraZoom =
      sec < 178.65
        ? interpolate(sec, [OUTRO_SEC, 178.65], [1.0, 1.045], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })
        : interpolate(sec, [178.65, 187.5], [1.045, 1.0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
    cameraOriginX = 0.7119;
    cameraOriginY = 0.3541;
  }

  if (beatPulse > 0 && sec < DECEL_START_SEC) {
    cameraZoom += beatPulse * (inHighEnergyRock ? 0.022 : 0.011);
  }
  if (sec >= DRUMS_ENTER_SEC && sec < DRUMS_ENTER_SEC + 0.35) {
    cameraZoom += (1 - (sec - DRUMS_ENTER_SEC) / 0.35) * 0.05;
  }

  // 4. 斜坡与翻滚确定性积分（高潮段流速加快 + 167.2s–175.85s 平滑减速，绝不倒退）
  const slopeBoostTravelPx =
    sec <= ROLL_START_SEC
      ? 0
      : integrateWindTravel(
          Math.min(sec, ROLL_LAND_SEC) - ROLL_START_SEC,
          SLOPE_BOOST_SEGMENTS,
        ) * 200;
  const slopeProgressPx =
    integrateDeceleratedDistance(
      sec,
      ROLL_START_SEC,
      DECEL_START_SEC,
      ROLL_LAND_SEC,
      620,
      0,
    ) + slopeBoostTravelPx;

  // 四阶段递进舞台与姿势匹配（stage 4 与减速段 stage 5 统一延续 rollExhaustedPaths，消除 167.2s 硬切跳变）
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
  } else if (slopeStageInfo.stage === 4 || slopeStageInfo.stage === 5) {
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
  // 减速至 177.8s 保持最低 34% 转速，彻底消除 02:49–02:54 单帧卡死停滞感
  const integratedRollStep = integrateDeceleratedDistance(
    sec,
    ROLL_START_SEC,
    DECEL_START_SEC,
    177.8,
    baseStepsPerSec,
    baseStepsPerSec * 0.34,
  );
  // 175.20s–175.85s 平滑交叉溶解衔接 decel_stop.png
  const decelStopOpacity = decelStopSrc
    ? clamp01((sec - (ROLL_LAND_SEC - 0.65)) / 0.65)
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

  // 磕坡尘埃微粒（翻滚颠簸及 174.5–175.85s 刹车滑行制动期间沿斜坡后上方溅起）
  const brakeDustFactor =
    sec >= 174.5 && sec < ROLL_LAND_SEC
      ? clamp01(1 - (sec - ROLL_LAND_SEC + 0.2) / 0.4) * 0.85
      : 0;
  const dustStrength = Math.max(wildFactor, brakeDustFactor);
  const dustParticles =
    dustStrength > 0 && sec >= ROLL_START_SEC && sec < ROLL_LAND_SEC
      ? Array.from({ length: 8 }, (_, i) => {
          const cycle = (sec * 2.8 + i * 0.14) % 1;
          const distBack = 36 + cycle * 280;
          const lift = Math.sin(cycle * Math.PI) * (28 + (i % 3) * 14);
          const px = surfaceX - distBack * Math.cos(theta) + lift * Math.sin(theta);
          const py = surfaceY - distBack * Math.sin(theta) - lift * Math.cos(theta);
          const r = (4 + (i % 3) * 2.5) * (1 - cycle * 0.5);
          return {
            px,
            py,
            r,
            opacity: (1 - cycle) * 0.4 * dustStrength,
            idx: i,
          };
        })
      : [];

  // 6. 远处随情绪轻柔游移的微光（替代死板固定的圆形角落雾块，停下前消隐）
  const preStopFade =
    sec >= 172.0 ? clamp01(1 - (sec - 172.0) / 3.6) : 1;
  const distantGlowOpacity =
    (sec < CHORUS_STRIP_SEC
      ? 0
      : sec < 158.65
        ? clamp01((sec - CHORUS_STRIP_SEC) / 2.0) * 0.14
        : 0.14 + clamp01((sec - 158.65) / 1.5) * 0.12) * preStopFade;
  const distantGlowX = 86 + Math.sin(sec * 0.9) * 4;
  const distantGlowY = 18 + Math.cos(sec * 0.7) * 3;

  // 7. 尾声同步水彩渗色与 03:07.5 重音收束参数
  const colorSteps: ColorStepEvent[] = getEventsByType(timeline, 'colorStep')
    .filter((ev) => Boolean(ev.part))
    .map((ev) => ({
      timeSec: ev.timeSec,
      part: ev.part!,
      durationSec: ev.durationSec,
      label: ev.label,
    }));
  const outroBloomProgress = clamp01((sec - 178.65) / 5.8);
  const usingCustomClimax = Boolean(climaxColorSrc && climaxLineartSrc);
  const outroLineartOpacity = usingCustomClimax
    ? 1 - 0.55 * clamp01((outroBloomProgress - 0.55) / 0.45)
    : 1;

  // 片尾柔和暖纸白淡出：精准卡在 187.50s (03:07.5) 最后重音镲片顺势漫溢
  const endFadeOpacity =
    sec >= 187.5
      ? Math.pow(
          clamp01((sec - 187.5) / Math.max(0.2, timeline.meta.durationSec - 187.5)),
          1.4,
        )
      : 0;

  // 字幕分场景动态避让与退场风格（按每条字幕自身的入场秒数或显式 layout 锁定，绝不随切镜跳位），以及 HUD 查询
  const resolveSceneLayoutAtSec = (atSec: number): LyricLayoutKey => {
    const atVerse1Cover =
      Boolean(verse1CoverSrc) &&
      atSec >= VERSE1_CLOSEUP_START_SEC &&
      atSec < VERSE1_CLOSEUP_END_SEC;
    const atQuestion =
      (atSec >= 88.5 && atSec < 92.0) || (atSec >= 157.65 && atSec < 161.0);
    if (atQuestion) return 'top-left';
    if (atVerse1Cover) return 'bottom-left';
    if (atSec < ROLL_START_SEC) return 'right-center';
    if (atSec >= ROLL_START_SEC && atSec < DECEL_START_SEC) return 'top-right';
    if (atSec >= ROLL_LAND_SEC) return 'bottom-right';
    return 'bottom-center';
  };
  const resolveExitStyleAtSec = (atSec: number): LyricExitStyle => {
    const atVerse1Cover =
      Boolean(verse1CoverSrc) &&
      atSec >= VERSE1_CLOSEUP_START_SEC &&
      atSec < VERSE1_CLOSEUP_END_SEC;
    const atQuestion =
      (atSec >= 88.5 && atSec < 92.0) || (atSec >= 157.65 && atSec < 161.0);
    if (atVerse1Cover || atQuestion || atSec < ROLL_START_SEC) return 'breeze';
    if (atSec >= ROLL_START_SEC && atSec < DECEL_START_SEC) {
      return 'roll-slope';
    }
    return 'fade-stop';
  };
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

        {/* 开场极简手绘片名（0.9s–6.2s 悬崖右侧留白浮现） */}
        <IntroTitleCard sec={sec} />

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
            {/* 远处随情绪游移的淡青/星夜微光预埋 */}
            {distantGlowOpacity > 0 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: distantGlowOpacity,
                  background: `radial-gradient(ellipse 32% 28% at ${distantGlowX.toFixed(1)}% ${distantGlowY.toFixed(1)}%, ${PALETTE.amberGold} 0%, ${PALETTE.teal} 34%, rgba(242,239,233,0) 100%)`,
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
                    intensity={inHighEnergyRock ? 1.0 : sec >= DECEL_START_SEC ? 0.45 : 0.85}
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
                      {/* 紧贴斜坡面的角色随动接触投影（消除悬空空转感） */}
                      <div
                        style={{
                          position: 'absolute',
                          left: surfaceX - 78,
                          top: surfaceY - 12,
                          width: 156,
                          height: 24,
                          borderRadius: '50%',
                          background: 'rgba(20, 20, 20, 0.34)',
                          filter: 'blur(4px)',
                          transform: `rotate(${slopeAngleDeg}deg) scale(${(1 - Math.min(0.38, bounceHeightPx / 85)).toFixed(3)})`,
                          opacity: 1 - Math.min(0.55, bounceHeightPx / 55),
                          pointerEvents: 'none',
                        }}
                      />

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

        {/* 幕次 5：尾声停下、伸手、从两手触点向四周同步水彩变彩 + 星芒辉光 + 漂浮光尘 */}
        {sec >= OUTRO_SEC && (
          <AbsoluteFill>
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
              progress={outroBloomProgress}
              revealMode="radial"
              originX={0.7119}
              originY={0.3541}
              displacementScale={76}
              maskSoftness={28}
              lineartBlendMode="multiply"
              lineartOpacity={outroLineartOpacity}
            />

            {/* 177.55–178.00s decel_stop 交叉叠化渐隐覆盖，消除切坐起瞬移感 */}
            {decelStopSrc && sec < OUTRO_SEC + 0.45 && (
              <Img
                src={staticFile(decelStopSrc)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: 1920,
                  height: 1080,
                  objectFit: 'cover',
                  mixBlendMode: 'multiply',
                  opacity: 1 - clamp01((sec - OUTRO_SEC) / 0.45),
                  pointerEvents: 'none',
                  display: 'block',
                }}
              />
            )}

            {/* 两手触点星芒辉光层（全彩晚霞后持续呼吸发光，并在 03:07.5 重音扩张衔接渐白） */}
            {sec >= 178.55 && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  mixBlendMode: 'screen',
                  pointerEvents: 'none',
                }}
              >
                {(() => {
                  const cx = 0.7119 * 1920;
                  const cy = 0.3541 * 1080;
                  const appear = clamp01((sec - 178.55) / 0.35);
                  const pulse = 1 + Math.sin(sec * 3.4) * 0.14;
                  const finaleBoost =
                    sec >= 187.5 ? 1 + clamp01((sec - 187.5) / 1.0) * 2.4 : 1;
                  const glowRadius = 110 * pulse * finaleBoost;
                  const starSize = 52 * pulse * (1 + (finaleBoost - 1) * 0.7);
                  return (
                    <>
                      <div
                        style={{
                          position: 'absolute',
                          left: cx - glowRadius,
                          top: cy - glowRadius,
                          width: glowRadius * 2,
                          height: glowRadius * 2,
                          borderRadius: '50%',
                          background:
                            'radial-gradient(circle, rgba(255,244,210,0.95) 0%, rgba(255,210,128,0.55) 38%, rgba(255,180,100,0) 75%)',
                          opacity: Math.min(1, appear * 0.92),
                        }}
                      />
                      <svg
                        width="1920"
                        height="1080"
                        viewBox="0 0 1920 1080"
                        style={{ position: 'absolute', inset: 0, opacity: appear }}
                      >
                        <path
                          d={`M ${cx} ${cy - starSize} L ${cx + starSize * 0.14} ${cy - starSize * 0.14} L ${cx + starSize} ${cy} L ${cx + starSize * 0.14} ${cy + starSize * 0.14} L ${cx} ${cy + starSize} L ${cx - starSize * 0.14} ${cy + starSize * 0.14} L ${cx - starSize} ${cy} L ${cx - starSize * 0.14} ${cy - starSize * 0.14} Z`}
                          fill="#FFF6DA"
                        />
                      </svg>
                    </>
                  );
                })()}
              </div>
            )}

            {/* 尾声漂浮晚霞光尘粒子（16 颗缓慢上升飘移，消除 11 秒凝滞感） */}
            <svg
              width="1920"
              height="1080"
              viewBox="0 0 1920 1080"
              style={{
                position: 'absolute',
                inset: 0,
                width: 1920,
                height: 1080,
                pointerEvents: 'none',
              }}
            >
              {Array.from({ length: 16 }, (_, i) => {
                const t = sec - OUTRO_SEC;
                const px =
                  ((i * 173 + t * (18 + (i % 4) * 7) + Math.sin(t * 0.9 + i) * 28) %
                    1920 +
                    1920) %
                  1920;
                const py =
                  ((980 - ((t * (26 + (i % 5) * 9) + i * 95) % 1020)) + 1080) %
                  1080;
                const r = 2.2 + (i % 3) * 1.4;
                const alpha =
                  0.22 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.1 + i * 1.3));
                return (
                  <circle
                    key={`outro-dust-${i}`}
                    cx={px}
                    cy={py}
                    r={r}
                    fill={i % 2 === 0 ? '#FFE7B3' : '#F3B8E8'}
                    opacity={alpha}
                  />
                );
              })}
            </svg>
            {/* 触碰金色双环冲击波 + 晚霞暖暮胶片光晕 */}
            <TouchShockwaveAndBloom sec={sec} />
          </AbsoluteFill>
        )}

        {/* 三次副歌爆发大字闪念冲击帧（仅持续 4–6 帧） */}
        <ImpactWordOverlay sec={sec} inverted={invertActive} />
      </VirtualCamera>

      {/* 副歌 2 最高潮漫画集中线 + 极轻色散（157.45s 切入特写瞬间归零） */}
      <MangaSpeedLinesOverlay
        sec={sec}
        beatPulse={beatPulse}
        inverted={invertActive}
      />

      {/* 幕间丝滑笔触/柔光转场遮罩 */}
      <SceneTransitionOverlay sec={sec} transitions={SCENE_TRANSITIONS} />

      {/* 电影宽银幕黑边 -> 尾声触碰瞬间破框解放（置于字幕层之下，绝不挡字） */}
      <CinematicLetterbox sec={sec} />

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
          sceneLayout={resolveSceneLayoutAtSec}
          exitStyle={resolveExitStyleAtSec}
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
