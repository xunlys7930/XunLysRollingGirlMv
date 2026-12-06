import React from 'react';
import { Composition, staticFile } from 'remotion';
import {
  OutroScene,
  outroSceneSchema,
  type OutroSceneProps,
} from './compositions/OutroScene';
import {
  RollingGirlFull,
  rollingGirlFullSchema,
  type RollingGirlFullProps,
} from './compositions/RollingGirlFull';
import {
  RollingLoopScene,
  rollingLoopSceneSchema,
  type RollingLoopSceneProps,
} from './compositions/RollingLoopScene';
import { resolveClipRange } from './lib/timeline';
import type { TimelineData } from './types/timeline';

const FALLBACK_EXAMPLE_TIMELINE: TimelineData = {
  meta: {
    schemaVersion: 1,
    referenceFps: 60,
    durationSec: 10,
  },
  acts: [
    {
      id: 'outro-preview',
      startSec: 0,
      endSec: 10,
      state: 'lineart-to-color',
    },
  ],
  beats: [
    { timeSec: 0, bar: 1, beat: 1 },
    { timeSec: 0.5, bar: 1, beat: 2 },
    { timeSec: 1, bar: 1, beat: 3 },
    { timeSec: 1.5, bar: 1, beat: 4 },
    { timeSec: 2, bar: 2, beat: 1 },
  ],
  accents: [{ timeSec: 2, type: 'ripple', strength: 0.35 }],
  lyrics: [
    {
      startSec: 7.5,
      endSec: 9.2,
      jp: '',
      zh: '示例字幕（非原词）',
      layout: 'bottom',
    },
  ],
  events: [
    { id: 'settle', type: 'characterStop', timeSec: 3.8 },
    { id: 'reach', type: 'handEnter', timeSec: 4.6 },
    { id: 'reveal', type: 'colorBloom', timeSec: 5.9, durationSec: 1.5 },
  ],
};

async function fetchJsonOrFallback(
  path: string,
  fallback: TimelineData,
): Promise<{ data: TimelineData; found: boolean }> {
  try {
    const res = await fetch(staticFile(path));
    if (!res.ok) {
      return { data: fallback, found: false };
    }
    const json = (await res.json()) as TimelineData;
    return { data: json, found: true };
  } catch {
    return { data: fallback, found: false };
  }
}

async function assetExists(path: string): Promise<boolean> {
  try {
    const res = await fetch(staticFile(path), { method: 'HEAD' });
    return res.ok;
  } catch {
    return false;
  }
}

const DEFAULT_DEMO_PROPS: OutroSceneProps = {
  timeline: FALLBACK_EXAMPLE_TIMELINE,
  clipStartSec: 0,
  originX: 0.5625,
  originY: 0.48,
  lineartBlendMode: 'multiply',
  lineartOpacity: 1,
  showHud: false,
  showSubtitles: true,
};

const DEFAULT_ROLL_PROPS: RollingLoopSceneProps = {
  mode: 'bw-solid',
  rollFps: 12,
  cyclesPerSec: 1.625,
  slopeAngleDeg: 16,
  showAfterimage: true,
  showFrameIndex: false,
  audioStartSec: 78.95,
};

const EXPECTED_INTRO_FRAMES = [
  'assets/roll_intro/intro_01.png',
  'assets/roll_intro/intro_02.png',
];

const EXPECTED_OUTRO_FRAMES = [
  'assets/roll_outro/outro_01.png',
  'assets/roll_outro/outro_02.png',
];

const EXPECTED_ROLL_FRAMES = Array.from(
  { length: 12 },
  (_, idx) => `assets/roll/frame_${String(idx + 1).padStart(2, '0')}.png`,
);

const EXPECTED_WILD_FRAMES = Array.from(
  { length: 12 },
  (_, idx) => `assets/roll_wild/frame_${String(idx + 1).padStart(2, '0')}.png`,
);

const EXPECTED_DIZZY_FRAMES = Array.from(
  { length: 12 },
  (_, idx) => `assets/roll_dizzy/frame_${String(idx + 1).padStart(2, '0')}.png`,
);

const EXPECTED_EXHAUSTED_FRAMES = Array.from(
  { length: 12 },
  (_, idx) => `assets/roll_exhausted/frame_${String(idx + 1).padStart(2, '0')}.png`,
);

const EXPECTED_HILLTOP_FRAMES = Array.from(
  { length: 8 },
  (_, idx) => `assets/intro_hilltop_frames/frame_${String(idx + 1).padStart(2, '0')}.png`,
);

const EXPECTED_CLOSEUP_FRAMES = Array.from(
  { length: 8 },
  (_, idx) => `assets/chorus_closeup_frames/frame_${String(idx + 1).padStart(2, '0')}.png`,
);

const EXPECTED_VERSE1_GAZE_FRAMES = Array.from(
  { length: 8 },
  (_, idx) => `assets/verse1_gaze_frames/frame_${String(idx + 1).padStart(2, '0')}.png`,
);

const EXPECTED_VERSE1_COVER_FRAMES = Array.from(
  { length: 8 },
  (_, idx) => `assets/verse1_cover_frames/frame_${String(idx + 1).padStart(2, '0')}.png`,
);

const EXPECTED_Q2_CLOSEUP_FRAMES = Array.from(
  { length: 8 },
  (_, idx) => `assets/question2_closeup_frames/frame_${String(idx + 1).padStart(2, '0')}.png`,
);

const DEFAULT_FULL_PROPS: RollingGirlFullProps = {
  timeline: FALLBACK_EXAMPLE_TIMELINE,
  originX: 0.7119,
  originY: 0.3541,
  showHud: false,
  showSubtitles: true,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="OutroDemo"
        component={OutroScene}
        schema={outroSceneSchema}
        width={1920}
        height={1080}
        fps={60}
        durationInFrames={600}
        defaultProps={DEFAULT_DEMO_PROPS}
        calculateMetadata={async ({ props }) => {
          const { data } = await fetchJsonOrFallback(
            'data/timeline.example.json',
            FALLBACK_EXAMPLE_TIMELINE,
          );
          const range = resolveClipRange(data, 0, data.meta.durationSec, 60);
          return {
            fps: 60,
            width: 1920,
            height: 1080,
            durationInFrames: range.durationInFrames,
            props: {
              ...props,
              timeline: data,
              clipStartSec: range.clipStartSec,
            },
          };
        }}
      />

      <Composition
        id="OutroRoughCut"
        component={OutroScene}
        schema={outroSceneSchema}
        width={1920}
        height={1080}
        fps={60}
        durationInFrames={600}
        defaultProps={{
          ...DEFAULT_DEMO_PROPS,
          showHud: true,
        }}
        calculateMetadata={async ({ props }) => {
          const exampleResult = await fetchJsonOrFallback(
            'data/timeline.example.json',
            FALLBACK_EXAMPLE_TIMELINE,
          );
          const localResult = await fetchJsonOrFallback(
            'data/timeline.json',
            exampleResult.data,
          );

          const timeline = localResult.data;
          const startSec = timeline.meta.roughCutStartSec ?? 0;
          const range = resolveClipRange(
            timeline,
            startSec,
            timeline.meta.durationSec,
            60,
          );

          const audioPath = timeline.meta.audio
            ? timeline.meta.audio.replace(/^public\//, '')
            : 'audio/rolling_girl.wav';
          const hasAudio =
            localResult.found && (await assetExists(audioPath));

          const [hasColor, hasLineart, hasSubjectMask] = await Promise.all([
            assetExists('assets/climax_color.png'),
            assetExists('assets/climax_lineart.png'),
            assetExists('assets/climax_subject_mask.png'),
          ]);
          const hasCustomAssets = hasColor && hasLineart;

          // 若检测到真实尾声双层素材，且尚未在 Studio 手动覆盖指尖坐标，则自动对准两指间暖金星光质心
          const usingPlaceholderOrigin =
            props.originX === 0.5625 && props.originY === 0.48;
          const resolvedOriginX =
            hasCustomAssets && usingPlaceholderOrigin ? 0.7119 : props.originX;
          const resolvedOriginY =
            hasCustomAssets && usingPlaceholderOrigin ? 0.3541 : props.originY;

          return {
            fps: 60,
            width: 1920,
            height: 1080,
            durationInFrames: range.durationInFrames,
            props: {
              ...props,
              timeline,
              clipStartSec: range.clipStartSec,
              audioSrc: hasAudio ? audioPath : undefined,
              colorAssetSrc: hasCustomAssets
                ? 'assets/climax_color.png'
                : undefined,
              lineartAssetSrc: hasCustomAssets
                ? 'assets/climax_lineart.png'
                : undefined,
              subjectMaskSrc:
                hasCustomAssets && hasSubjectMask
                  ? 'assets/climax_subject_mask.png'
                  : undefined,
              revealMode:
                props.revealMode ??
                (hasCustomAssets && hasSubjectMask ? 'segmented' : 'radial'),
              originX: resolvedOriginX,
              originY: resolvedOriginY,
            },
          };
        }}
      />

      <Composition
        id="RollingLoopPreview"
        component={RollingLoopScene}
        schema={rollingLoopSceneSchema}
        width={1920}
        height={1080}
        fps={60}
        durationInFrames={480}
        defaultProps={DEFAULT_ROLL_PROPS}
        calculateMetadata={async ({ props }) => {
          const [hasAudio, introFlags, frameFlags] = await Promise.all([
            assetExists('audio/rolling_girl.wav'),
            Promise.all(EXPECTED_INTRO_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_ROLL_FRAMES.map((p) => assetExists(p))),
          ]);
          let contiguousCount = 0;
          for (const ok of frameFlags) {
            if (!ok) break;
            contiguousCount++;
          }
          const availableSprites =
            contiguousCount >= 4
              ? EXPECTED_ROLL_FRAMES.slice(0, contiguousCount)
              : undefined;
          const availableIntro = introFlags.every(Boolean)
            ? EXPECTED_INTRO_FRAMES
            : undefined;

          return {
            fps: 60,
            width: 1920,
            height: 1080,
            durationInFrames: 480,
            props: {
              ...props,
              audioSrc: hasAudio ? 'audio/rolling_girl.wav' : undefined,
              introSpritePaths: availableIntro,
              spritePaths: availableSprites,
            },
          };
        }}
      />

      <Composition
        id="RollingGirlFull"
        component={RollingGirlFull}
        schema={rollingGirlFullSchema}
        width={1920}
        height={1080}
        fps={60}
        durationInFrames={600}
        defaultProps={DEFAULT_FULL_PROPS}
        calculateMetadata={async ({ props }) => {
          const exampleResult = await fetchJsonOrFallback(
            'data/timeline.example.json',
            FALLBACK_EXAMPLE_TIMELINE,
          );
          const localResult = await fetchJsonOrFallback(
            'data/timeline.json',
            exampleResult.data,
          );
          const baseTimeline = localResult.data;
          const timeline =
            props.timeline.lyrics.length > 0 && baseTimeline.lyrics.length === 0
              ? { ...baseTimeline, lyrics: props.timeline.lyrics }
              : baseTimeline;
          const range = resolveClipRange(
            timeline,
            0,
            timeline.meta.durationSec,
            60,
          );

          const audioPath = timeline.meta.audio
            ? timeline.meta.audio.replace(/^public\//, '')
            : 'audio/rolling_girl.wav';

          const [
            hasAudio,
            hasHilltop,
            hasVerse1Gaze,
            hasVerse1Cover,
            hasChorusCloseup,
            hasQuestion2Closeup,
            hasDecelStop,
            hasClimaxColor,
            hasClimaxLineart,
            hasClimaxMask,
            introFlags,
            outroFlags,
            loopFlags,
            wildFlags,
            dizzyFlags,
            exhaustedFlags,
            hilltopFrameFlags,
            verse1GazeFrameFlags,
            verse1CoverFrameFlags,
            closeupFrameFlags,
            q2CloseupFrameFlags,
          ] = await Promise.all([
            localResult.found ? assetExists(audioPath) : Promise.resolve(false),
            assetExists('assets/intro_hilltop.png'),
            assetExists('assets/verse1_gaze.png'),
            assetExists('assets/verse1_cover.png'),
            assetExists('assets/chorus_closeup.png'),
            assetExists('assets/question2_closeup.png'),
            assetExists('assets/decel_stop.png'),
            assetExists('assets/climax_color.png'),
            assetExists('assets/climax_lineart.png'),
            assetExists('assets/climax_subject_mask.png'),
            Promise.all(EXPECTED_INTRO_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_OUTRO_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_ROLL_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_WILD_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_DIZZY_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_EXHAUSTED_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_HILLTOP_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_VERSE1_GAZE_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_VERSE1_COVER_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_CLOSEUP_FRAMES.map((p) => assetExists(p))),
            Promise.all(EXPECTED_Q2_CLOSEUP_FRAMES.map((p) => assetExists(p))),
          ]);

          const countContiguous = (flags: boolean[]): number => {
            let n = 0;
            for (const ok of flags) {
              if (!ok) break;
              n++;
            }
            return n;
          };

          const contiguousLoop = countContiguous(loopFlags);
          const contiguousWild = countContiguous(wildFlags);
          const contiguousDizzy = countContiguous(dizzyFlags);
          const contiguousExhausted = countContiguous(exhaustedFlags);
          const contiguousHilltop = countContiguous(hilltopFrameFlags);
          const contiguousVerse1Gaze = countContiguous(verse1GazeFrameFlags);
          const contiguousVerse1Cover = countContiguous(verse1CoverFrameFlags);
          const contiguousCloseup = countContiguous(closeupFrameFlags);
          const contiguousQ2Closeup = countContiguous(q2CloseupFrameFlags);

          const hasCustomClimax = hasClimaxColor && hasClimaxLineart;

          return {
            fps: 60,
            width: 1920,
            height: 1080,
            durationInFrames: range.durationInFrames,
            props: {
              ...props,
              timeline,
              audioSrc: hasAudio ? audioPath : undefined,
              hilltopAssetSrc: hasHilltop
                ? 'assets/intro_hilltop.png'
                : undefined,
              hilltopFramePaths:
                contiguousHilltop >= 2
                  ? EXPECTED_HILLTOP_FRAMES.slice(0, contiguousHilltop)
                  : undefined,
              verse1GazeSrc: hasVerse1Gaze
                ? 'assets/verse1_gaze.png'
                : undefined,
              verse1GazeFramePaths:
                contiguousVerse1Gaze >= 2
                  ? EXPECTED_VERSE1_GAZE_FRAMES.slice(0, contiguousVerse1Gaze)
                  : undefined,
              verse1CoverSrc: hasVerse1Cover
                ? 'assets/verse1_cover.png'
                : undefined,
              verse1CoverFramePaths:
                contiguousVerse1Cover >= 2
                  ? EXPECTED_VERSE1_COVER_FRAMES.slice(0, contiguousVerse1Cover)
                  : undefined,
              chorusCloseupAssetSrc: hasChorusCloseup
                ? 'assets/chorus_closeup.png'
                : undefined,
              chorusCloseupFramePaths:
                contiguousCloseup >= 2
                  ? EXPECTED_CLOSEUP_FRAMES.slice(0, contiguousCloseup)
                  : undefined,
              question2CloseupSrc: hasQuestion2Closeup
                ? 'assets/question2_closeup.png'
                : undefined,
              question2CloseupFramePaths:
                contiguousQ2Closeup >= 2
                  ? EXPECTED_Q2_CLOSEUP_FRAMES.slice(0, contiguousQ2Closeup)
                  : undefined,
              decelStopSrc: hasDecelStop
                ? 'assets/decel_stop.png'
                : undefined,
              climaxColorSrc: hasCustomClimax
                ? 'assets/climax_color.png'
                : undefined,
              climaxLineartSrc: hasCustomClimax
                ? 'assets/climax_lineart.png'
                : undefined,
              climaxSubjectMaskSrc:
                hasCustomClimax && hasClimaxMask
                  ? 'assets/climax_subject_mask.png'
                  : undefined,
              rollIntroPaths: introFlags.every(Boolean)
                ? EXPECTED_INTRO_FRAMES
                : undefined,
              rollLoopPaths:
                contiguousLoop >= 4
                  ? EXPECTED_ROLL_FRAMES.slice(0, contiguousLoop)
                  : undefined,
              rollWildPaths:
                contiguousWild >= 4
                  ? EXPECTED_WILD_FRAMES.slice(0, contiguousWild)
                  : undefined,
              rollDizzyPaths:
                contiguousDizzy >= 4
                  ? EXPECTED_DIZZY_FRAMES.slice(0, contiguousDizzy)
                  : undefined,
              rollExhaustedPaths:
                contiguousExhausted >= 4
                  ? EXPECTED_EXHAUSTED_FRAMES.slice(0, contiguousExhausted)
                  : undefined,
              rollOutroPaths: outroFlags.every(Boolean)
                ? EXPECTED_OUTRO_FRAMES
                : undefined,
            },
          };
        }}
      />
    </>
  );
};
