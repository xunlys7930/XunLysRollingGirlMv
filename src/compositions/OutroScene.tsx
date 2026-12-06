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
import { KineticLyrics } from '../components/KineticLyrics';
import {
  OutroPlaceholderColor,
  OutroPlaceholderLineart,
} from '../components/OutroPlaceholderArt';
import { PaperTexture } from '../components/PaperTexture';
import { RoughCutHud } from '../components/RoughCutHud';
import {
  frameToAbsoluteSec,
  getActiveAct,
  getActiveLyricCue,
  getCurrentBeat,
  getEventByType,
  getEventsByType,
  quantizeFrame,
  secToFrame,
} from '../lib/timeline';
import { PALETTE } from '../theme/palette';
import type { TimelineData } from '../types/timeline';

export const timelineSchema: z.ZodType<TimelineData> = z.object({
  meta: z.object({
    schemaVersion: z.number(),
    referenceFps: z.number(),
    durationSec: z.number(),
    workingStatus: z.string().optional(),
    audio: z.string().optional(),
    bpm: z.number().optional(),
    beatIntervalSec: z.number().optional(),
    beatGridOriginSec: z.number().optional(),
    beatGridBasis: z.string().optional(),
    lyricCueBasis: z.string().optional(),
    lyricReference: z.string().optional(),
    roughCutStartSec: z.number().optional(),
  }),
  acts: z.array(
    z.object({
      id: z.string(),
      startSec: z.number(),
      endSec: z.number(),
      state: z.string(),
    }),
  ),
  beats: z.array(
    z.object({
      timeSec: z.number(),
      bar: z.number(),
      beat: z.number(),
    }),
  ),
  accents: z.array(
    z.object({
      timeSec: z.number(),
      type: z.string(),
      strength: z.number(),
    }),
  ),
  lyrics: z.array(
    z.object({
      startSec: z.number(),
      endSec: z.number(),
      jp: z.string(),
      zh: z.string(),
      layout: z.string().optional(),
      exitStyle: z.enum(['breeze', 'roll-slope', 'fade-stop']).optional(),
      jpCharTimesSec: z.array(z.number()).optional(),
      zhCharTimesSec: z.array(z.number()).optional(),
    }),
  ),
  events: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      timeSec: z.number(),
      durationSec: z.number().optional(),
      part: z.string().optional(),
      label: z.string().optional(),
    }),
  ),
  lyricCues: z
    .array(
      z.object({
        timeSec: z.number(),
        id: z.string(),
        note: z.string(),
        confidence: z.string().optional(),
      }),
    )
    .optional(),
});

export const outroSceneSchema = z.object({
  timeline: timelineSchema,
  clipStartSec: z.number().min(0),
  audioSrc: z.string().optional(),
  colorAssetSrc: z.string().optional(),
  lineartAssetSrc: z.string().optional(),
  subjectMaskSrc: z.string().optional(),
  revealMode: z.enum(['radial', 'segmented']).optional(),
  characterStopSec: z.number().optional(),
  handEnterSec: z.number().optional(),
  colorBloomStartSec: z.number().optional(),
  colorBloomDurationSec: z.number().optional(),
  originX: z.number().min(0).max(1),
  originY: z.number().min(0).max(1),
  lineartBlendMode: z.enum(['multiply', 'normal']),
  lineartOpacity: z.number().min(0).max(1),
  showHud: z.boolean(),
  showSubtitles: z.boolean(),
});

export type OutroSceneProps = z.infer<typeof outroSceneSchema>;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export const OutroScene: React.FC<OutroSceneProps> = ({
  timeline,
  clipStartSec,
  audioSrc,
  colorAssetSrc,
  lineartAssetSrc,
  subjectMaskSrc,
  revealMode,
  characterStopSec: stopOverride,
  handEnterSec: handOverride,
  colorBloomStartSec: bloomStartOverride,
  colorBloomDurationSec: bloomDurationOverride,
  originX,
  originY,
  lineartBlendMode,
  lineartOpacity,
  showHud,
  showSubtitles,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const absoluteSec = frameToAbsoluteSec(frame, fps, clipStartSec);
  const steppedFrame = quantizeFrame(frame, fps, 12);
  const steppedSec = frameToAbsoluteSec(steppedFrame, fps, clipStartSec);

  const stopEvent = getEventByType(timeline, 'characterStop');
  const handEvent = getEventByType(timeline, 'handEnter');
  const bloomEvent = getEventByType(timeline, 'colorBloom');

  const fromTimelineEvents = Boolean(stopEvent && handEvent && bloomEvent);

  const usingCustomAssets = Boolean(colorAssetSrc && lineartAssetSrc);
  const characterStopSec = stopOverride ?? stopEvent?.timeSec ?? 181.2;
  const handEnterSec = handOverride ?? handEvent?.timeSec ?? 182.2;
  const colorBloomStartSec = bloomStartOverride ?? bloomEvent?.timeSec ?? 183.4;
  const colorBloomDurationSec =
    bloomDurationOverride ??
    bloomEvent?.durationSec ??
    (usingCustomAssets ? 2.6 : 1.5);

  // 角色停下与伸手采用 12 fps 量化时间，保留手书抽帧感
  const settleProgress = clamp01(
    (steppedSec - (characterStopSec - 1.4)) / 1.4,
  );
  const handEnterProgress = clamp01((steppedSec - handEnterSec) / 0.85);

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
    skyStep && absoluteSec >= skyStep.timeSec
      ? clamp01((absoluteSec - skyStep.timeSec) / (skyStep.durationSec ?? 0.45))
      : 0;

  // 遮罩扩散与镜头推近采用 60 fps 流畅渲染
  const bloomProgress =
    colorBloomDurationSec > 0
      ? clamp01((absoluteSec - colorBloomStartSec) / colorBloomDurationSec)
      : absoluteSec >= colorBloomStartSec
        ? 1
        : 0;

  // 克制的慢速推镜（全彩层与线稿层同框同步缩放，永不错位）
  const cameraScale = interpolate(
    frame,
    [0, Math.max(1, durationInFrames - 1)],
    [1.0, 1.03],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  // 重音涟漪（如 timeline.accents 存在 ripple）
  const activeRipples = timeline.accents.filter(
    (a) =>
      a.type === 'ripple' &&
      absoluteSec >= a.timeSec &&
      absoluteSec < a.timeSec + 1.2,
  );

  // 当存在音节阶跃事件时，保持分部位染色期间线稿 100% 饱满，直到最后天空展开时再衰减以还原原画通透感
  const effectiveLineartOpacity = usingCustomAssets
    ? colorSteps.length > 0
      ? lineartOpacity * (1 - 0.55 * skyFade)
      : lineartOpacity * (1 - 0.55 * bloomProgress)
    : lineartOpacity;

  // 计算当前触发到的音节步骤，供 HUD 实时显示
  let activeColorStep:
    | { index: number; total: number; label: string; timeSec: number }
    | undefined;
  if (colorSteps.length > 0) {
    let lastIdx = -1;
    for (let i = 0; i < colorSteps.length; i++) {
      if (absoluteSec >= colorSteps[i].timeSec) {
        lastIdx = i;
      } else {
        break;
      }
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

  const colorLayer = usingCustomAssets ? (
    <Img
      src={staticFile(colorAssetSrc!)}
      style={{
        width: 1920,
        height: 1080,
        objectFit: 'cover',
        display: 'block',
      }}
    />
  ) : (
    <OutroPlaceholderColor
      settleProgress={settleProgress}
      handEnterProgress={handEnterProgress}
      steppedFrame={steppedFrame}
      originX={originX}
      originY={originY}
    />
  );

  const lineartLayer = usingCustomAssets ? (
    <Img
      src={staticFile(lineartAssetSrc!)}
      style={{
        width: 1920,
        height: 1080,
        objectFit: 'cover',
        display: 'block',
      }}
    />
  ) : (
    <OutroPlaceholderLineart
      settleProgress={settleProgress}
      handEnterProgress={handEnterProgress}
      steppedFrame={steppedFrame}
      originX={originX}
      originY={originY}
    />
  );

  const currentBeat = showHud ? getCurrentBeat(timeline, absoluteSec) : undefined;
  const currentAct = showHud ? getActiveAct(timeline, absoluteSec) : undefined;
  const { current: currentCue, next: nextCue } = showHud
    ? getActiveLyricCue(timeline, absoluteSec)
    : {};

  return (
    <AbsoluteFill style={{ backgroundColor: PALETTE.paper }}>
      {audioSrc && (
        <Audio
          src={staticFile(audioSrc)}
          startFrom={secToFrame(clipStartSec, fps)}
        />
      )}

      {/* 同步镜头容器：将纸底与双层画面放在同一堆叠上下文中，确保 multiply 正常透出纸底 */}
      <AbsoluteFill
        style={{
          transform: `scale(${cameraScale})`,
          transformOrigin: `${originX * 100}% ${originY * 100}%`,
        }}
      >
        <PaperTexture />

        <ColorBloomReveal
          colorLayer={colorLayer}
          lineartLayer={lineartLayer}
          progress={bloomProgress}
          revealMode={revealMode}
          subjectMaskSrc={subjectMaskSrc}
          colorSteps={colorSteps.length > 0 ? colorSteps : undefined}
          currentSec={absoluteSec}
          originX={originX}
          originY={originY}
          lineartBlendMode={lineartBlendMode}
          lineartOpacity={effectiveLineartOpacity}
        />

        {/* 重音墨水涟漪 */}
        {activeRipples.map((ripple) => {
          const age = absoluteSec - ripple.timeSec;
          const t = clamp01(age / 1.2);
          const radius = 36 + t * 280 * Math.max(0.4, ripple.strength);
          const opacity = (1 - t) * 0.35 * ripple.strength;
          return (
            <div
              key={`${ripple.type}-${ripple.timeSec}`}
              style={{
                position: 'absolute',
                left: originX * 1920 - radius,
                top: originY * 1080 - radius,
                width: radius * 2,
                height: radius * 2,
                borderRadius: '50%',
                border: `2px solid ${PALETTE.ink}`,
                opacity,
                pointerEvents: 'none',
              }}
            />
          );
        })}
      </AbsoluteFill>

      {/* 克制的手书风字幕层 */}
      {showSubtitles && (
        <KineticLyrics
          lyrics={timeline.lyrics}
          sec={absoluteSec}
          sceneLayout="bottom-center"
          exitStyle="fade-stop"
        />
      )}

      {/* 灰模辅助 HUD */}
      {showHud && (
        <RoughCutHud
          absoluteSec={absoluteSec}
          frame={frame}
          clipStartSec={clipStartSec}
          beat={currentBeat}
          act={currentAct}
          currentCue={currentCue}
          nextCue={nextCue}
          timingSummary={{
            characterStopSec,
            handEnterSec,
            colorBloomStartSec,
            colorBloomDurationSec,
            fromTimelineEvents,
          }}
          activeColorStep={activeColorStep}
          usingCustomAssets={usingCustomAssets}
        />
      )}
    </AbsoluteFill>
  );
};
