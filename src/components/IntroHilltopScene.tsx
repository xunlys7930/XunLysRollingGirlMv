import React from 'react';
import { AbsoluteFill } from 'remotion';
import { PALETTE } from '../theme/palette';
import type { TimelineAccent } from '../types/timeline';
import { WindAnimatedImage } from './WindAnimatedImage';

export interface IntroHilltopSceneProps {
  sec: number;
  frame: number;
  fps: number;
  accents: TimelineAccent[];
  hilltopAssetSrc?: string;
  hilltopFramePaths?: string[];
  /** 自我安慰失稳时的轻微错位偏移（像素） */
  glitchOffsetPx?: number;
  /** 连续风行时间（秒） */
  windTravelSec?: number;
  /** 风势强度（0.5–2.5） */
  windIntensity?: number;
  /** 鼓点强拍脉冲 0–1 */
  beatPulse?: number;
  /** 额外触发阵风的时刻列表 */
  extraGustTimesSec?: number[];
  /** 是否在右上方淡入远方 16° 虚线斜坡预告线 */
  showHorizonHint?: boolean;
  horizonHintOpacity?: number;
  /** 鼓点进场后的边缘呼吸暗角强度 0–1 */
  vignetteStrength?: number;
}

export const IntroHilltopScene: React.FC<IntroHilltopSceneProps> = ({
  sec,
  frame,
  fps,
  accents,
  hilltopAssetSrc,
  hilltopFramePaths,
  glitchOffsetPx = 0,
  windTravelSec,
  windIntensity = 1,
  beatPulse = 0,
  extraGustTimesSec = [],
  showHorizonHint = false,
  horizonHintOpacity = 0,
  vignetteStrength = 0,
}) => {
  const activeRipples = accents.filter(
    (a) => a.type === 'ripple' && sec >= a.timeSec && sec < a.timeSec + 1.4,
  );
  const gustTimesSec = [
    ...accents.filter((a) => a.type === 'ripple').map((a) => a.timeSec),
    ...extraGustTimesSec,
  ];
  const isThreeFrameHilltop =
    Boolean(hilltopFramePaths && hilltopFramePaths.length === 3);

  const dynamicParticleCount =
    windIntensity >= 1.5 ? 16 : windIntensity >= 1.0 ? 10 : 6;
  const dynamicStreakIntensity =
    windIntensity >= 1.5 ? 0.52 : windIntensity >= 1.0 ? 0.28 : 0.16;
  const vignetteOpacity =
    vignetteStrength > 0
      ? Math.min(0.24, vignetteStrength * 0.14 + beatPulse * 0.04)
      : 0;

  // 轻微发梢随风呼吸（确定性）
  const breeze = Math.sin(sec * 2.2) * 3.5;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {hilltopAssetSrc ? (
        <WindAnimatedImage
          src={hilltopAssetSrc}
          framePaths={hilltopFramePaths}
          frame={frame}
          fps={fps}
          rhythmMode="gust"
          cycleFps={5}
          pingPong={true}
          gustTimesSec={gustTimesSec}
          calmIntroSec={isThreeFrameHilltop ? 0.85 : 0}
          restingFloorIndex={isThreeFrameHilltop ? 1 : 0}
          windTravelSec={windTravelSec}
          windIntensity={windIntensity}
          beatPulse={beatPulse}
          particleStyle="leaves"
          particleCount={dynamicParticleCount}
          streakIntensity={dynamicStreakIntensity}
          glitchOffsetPx={glitchOffsetPx}
        />
      ) : (
        <svg
          width="1920"
          height="1080"
          viewBox="0 0 1920 1080"
          style={{
            display: 'block',
            width: 1920,
            height: 1080,
            transform:
              glitchOffsetPx !== 0
                ? `translate(${glitchOffsetPx}px, 0px)`
                : undefined,
          }}
        >
          {/* 远处极其克制的地平线留白线 */}
          <line
            x1="0"
            y1="560"
            x2="1920"
            y2="585"
            stroke={PALETTE.charcoal}
            strokeWidth="2"
            strokeDasharray="18 10"
            opacity="0.28"
          />

          {/* 左侧山顶向右下无限倾泻的墨黑斜坡 */}
          <path
            d="M -40 530 Q 260 515 470 575 L 1960 985 L 1960 1120 L -40 1120 Z"
            fill={PALETTE.ink}
          />

          {/* 站在山顶边缘迎风望向远方的猫耳少女背影剪影 */}
          <g transform="translate(360, 415)" fill={PALETTE.ink}>
            <path
              d={`M -18 -26 C -68 -10, ${-88 + breeze} 62, ${-58 + breeze} 118 C -28 96, -12 52, -4 8 Z`}
              fill={PALETTE.charcoal}
            />
            <path
              d={`M -8 78 C -58 92, ${-74 - breeze * 0.6} 134, ${-44 - breeze * 0.6} 152`}
              fill="none"
              stroke={PALETTE.ink}
              strokeWidth="12"
              strokeLinecap="round"
            />
            <circle cx="0" cy="-42" r="22" />
            <polygon points="-20,-54 -28,-82 -6,-62" />
            <polygon points="20,-54 28,-82 6,-62" />
            <path d="M -22 -18 L 22 -18 L 42 52 L -36 52 Z" />
            <path d="M -18 52 L 24 52 L 32 96 L -24 96 Z" />
            <line
              x1="-8"
              y1="96"
              x2="-10"
              y2="146"
              stroke={PALETTE.ink}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <line
              x1="10"
              y1="96"
              x2="14"
              y2="148"
              stroke={PALETTE.ink}
              strokeWidth="8"
              strokeLinecap="round"
            />
          </g>
        </svg>
      )}

      {/* 第一句歌词进入后飘落的碎石与草籽微粒（替代静态辅助虚线，配合倾倒运镜蓄力） */}
      {showHorizonHint && horizonHintOpacity > 0.01 && (
        <svg
          width="1920"
          height="1080"
          viewBox="0 0 1920 1080"
          style={{
            position: 'absolute',
            inset: 0,
            width: 1920,
            height: 1080,
            opacity: horizonHintOpacity * 0.65,
            pointerEvents: 'none',
          }}
        >
          {Array.from({ length: 14 }, (_, i) => {
            const speed = 260 + (i % 5) * 90;
            const tCycle = (sec * (speed / 1100) + i * 0.13) % 1;
            const px = 440 + tCycle * 1480 + (i % 3) * 45;
            const py = 540 + (i % 4) * 95 + tCycle * 425;
            const r = 2 + (i % 3) * 1.4;
            const rot = (sec * 180 + i * 47) % 360;
            return (
              <g
                key={`debris-${i}`}
                transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${rot.toFixed(1)})`}
                opacity={0.35 + (i % 3) * 0.18}
              >
                <polygon
                  points={`0,${-r} ${r * 0.9},${r * 0.6} ${-r * 0.8},${r * 0.4}`}
                  fill={PALETTE.charcoal}
                />
              </g>
            );
          })}
        </svg>
      )}

      {/* 鼓点进场后的轻柔边缘呼吸暗角（扩展至安全边距，避免镜头旋转时露出边缘接缝） */}
      {vignetteOpacity > 0 && (
        <div
          style={{
            position: 'absolute',
            left: -420,
            top: -320,
            width: 2760,
            height: 1720,
            opacity: vignetteOpacity,
            background:
              'radial-gradient(ellipse at 36% 46%, rgba(20,20,20,0) 42%, rgba(20,20,20,0.85) 100%)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* 钢琴重音墨水涟漪 */}
      {activeRipples.map((ripple) => {
        const t = Math.max(0, Math.min(1, (sec - ripple.timeSec) / 1.4));
        const radius = 32 + t * 340 * Math.max(0.5, ripple.strength);
        const opacity = (1 - t) * 0.38 * ripple.strength;
        return (
          <div
            key={`${ripple.type}-${ripple.timeSec}`}
            style={{
              position: 'absolute',
              left: (hilltopAssetSrc ? 415 : 360) - radius,
              top: (hilltopAssetSrc ? 420 : 415) - radius,
              width: radius * 2,
              height: radius * 2,
              borderRadius: '50%',
              border: `2px solid ${PALETTE.ink}`,
              opacity,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
