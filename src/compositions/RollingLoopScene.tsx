import React from 'react';
import {
  AbsoluteFill,
  Audio,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { z } from 'zod';
import { InfiniteSlope } from '../components/InfiniteSlope';
import { PaperTexture } from '../components/PaperTexture';
import { RollingGirlSprite } from '../components/RollingGirlSprite';
import { secToFrame } from '../lib/timeline';

export const rollingLoopSceneSchema = z.object({
  mode: z.enum(['bw-solid', 'lineart-only']),
  rollFps: z.number().min(4).max(24),
  cyclesPerSec: z.number().min(0.5).max(4),
  slopeAngleDeg: z.number().min(0).max(35),
  showAfterimage: z.boolean(),
  showFrameIndex: z.boolean(),
  audioSrc: z.string().optional(),
  audioStartSec: z.number().min(0),
  introSpritePaths: z.array(z.string()).optional(),
  spritePaths: z.array(z.string()).optional(),
});

export type RollingLoopSceneProps = z.infer<typeof rollingLoopSceneSchema>;

export const RollingLoopScene: React.FC<RollingLoopSceneProps> = ({
  mode,
  rollFps,
  cyclesPerSec,
  slopeAngleDeg,
  showAfterimage,
  showFrameIndex,
  audioSrc,
  audioStartSec,
  introSpritePaths,
  spritePaths,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const sec = frame / fps;
  // 60 fps 连续推进的斜坡像素位移
  const slopeProgressPx = sec * 620 * (cyclesPerSec / 1.625);
  const usingSprites = Boolean(spritePaths && spritePaths.length > 0);
  const poseCount = usingSprites ? spritePaths!.length : 8;
  const effectiveRollFps = Math.min(
    fps,
    Math.max(rollFps, Math.round(cyclesPerSec * poseCount)),
  );
  const stepFrames = Math.max(1, Math.round(fps / effectiveRollFps));
  const totalSteps = Math.floor(frame / stepFrames);
  const introSteps = (introSpritePaths?.length ?? 0) * 2;
  const inIntro = usingSprites && totalSteps < introSteps;

  // 按 InfiniteSlope 旋转后的坡面方程精准定位角色，使其底部/团身外缘紧贴斜坡表面
  const spriteSize = 440;
  const theta = (slopeAngleDeg * Math.PI) / 180;
  const dx = 860 - 960;
  const dy = 660 - 540;
  const surfaceX = 960 + dx * Math.cos(theta) - dy * Math.sin(theta);
  const surfaceY = 540 + dx * Math.sin(theta) + dy * Math.cos(theta);
  const normalOffset = usingSprites ? spriteSize * 0.41 : spriteSize * 0.46;
  const centerX = surfaceX + normalOffset * Math.sin(theta);
  const centerY = surfaceY - normalOffset * Math.cos(theta);
  const spriteLeft = Math.round(centerX - spriteSize / 2);
  const spriteTop = Math.round(centerY - spriteSize / 2);

  return (
    <AbsoluteFill>
      {audioSrc && (
        <Audio
          src={staticFile(audioSrc)}
          startFrom={secToFrame(audioStartSec, fps)}
        />
      )}

      <PaperTexture />

      <InfiniteSlope
        progressPx={slopeProgressPx}
        slopeAngleDeg={slopeAngleDeg}
        mode={mode}
        intensity={mode === 'bw-solid' ? 0.75 : 0.95}
      />

      {/* 仅用 left/top 定位，不用 transform 包裹，保证内部 multiply 与纸底/远景正常混合 */}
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
          rollFps={rollFps}
          cyclesPerSec={cyclesPerSec}
          introSpritePaths={introSpritePaths}
          spritePaths={spritePaths}
          mode={mode}
          showAfterimage={showAfterimage}
          showFrameIndex={showFrameIndex}
          slopeAngleDeg={slopeAngleDeg}
          size={spriteSize}
        />
      </div>

      {/* 轻量化调试角标 */}
      <div
        style={{
          position: 'absolute',
          top: 28,
          left: 32,
          backgroundColor: 'rgba(20, 20, 20, 0.78)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: 10,
          padding: '12px 18px',
          color: '#F8F6F0',
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          fontSize: 18,
          lineHeight: 1.45,
          pointerEvents: 'none',
        }}
      >
        <div>
          <strong>RollingLoopPreview</strong> · {mode} · {cyclesPerSec} 圈/秒
        </div>
        <div style={{ fontSize: 15, opacity: 0.85 }}>
          阶段：
          {inIntro
            ? '起滚失衡入场 (roll_intro/)'
            : usingSprites
              ? `${poseCount} 帧连续翻滚 · ${effectiveRollFps}fps`
              : '剪影占位 SVG'}
          {'  |  '}
          {`${(audioStartSec + sec).toFixed(2)}s (#${frame})`}
        </div>
      </div>
    </AbsoluteFill>
  );
};
