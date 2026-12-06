import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { pickWindFrameIndex, type WindRhythmMode } from '../lib/wind';
import { PALETTE } from '../theme/palette';

export interface WindAnimatedImageProps {
  /** 主原画路径（当未提供多帧手绘序列或序列不足 2 张时使用） */
  src: string;
  /** 可选的多帧手绘循环序列（如 3–4 张构图一致、仅头发/裙摆微动的原画） */
  framePaths?: string[];
  frame: number;
  fps: number;
  /** 风动节奏模式：gust（非均匀阵风呼吸）或 pingpong（等速往返） */
  rhythmMode?: WindRhythmMode;
  /** 手书换帧频率（帧/秒），默认 5 fps（约 0.20 秒一帧） */
  cycleFps?: number;
  /** 是否使用乒乓往返循环（如 0->1->2->1），风吹起伏更自然 */
  pingPong?: boolean;
  /** 可选阵风触发时刻（秒），命中时触发完整拂风掠过 */
  gustTimesSec?: number[];
  /** 开场静风期（秒），在此期间停留在首帧 */
  calmIntroSec?: number;
  /** 静息底帧索引（跳过袖摆/姿态变化过大的首帧，避免机械开合） */
  restingFloorIndex?: number;
  /** 连续积分后的等效风行时间（秒），防止风速突变时粒子与风迹线瞬移 */
  windTravelSec?: number;
  /** 风势强度（默认 1，鼓点进场可提升至 1.8+，加快呼吸换帧与风迹线密度） */
  windIntensity?: number;
  /** 鼓点强拍脉冲 0–1，瞬间提亮风迹线 */
  beatPulse?: number;
  /** 单张原画模式下开启极克制的局部发尾 60fps 柔动（零五官变形、零切帧跳动） */
  subtleHairSway?: boolean;
  /** 漂浮粒子风格：悬崖草叶或特写星尘 */
  particleStyle?: 'leaves' | 'sparks';
  particleCount?: number;
  streakIntensity?: number;
  glitchOffsetPx?: number;
}

const WIDTH = 1920;
const HEIGHT = 1080;

export const WindAnimatedImage: React.FC<WindAnimatedImageProps> = ({
  src,
  framePaths,
  frame,
  fps,
  rhythmMode = 'gust',
  cycleFps = 5,
  pingPong = true,
  gustTimesSec,
  calmIntroSec = 0,
  restingFloorIndex = 0,
  windTravelSec,
  windIntensity = 1,
  beatPulse = 0,
  subtleHairSway = false,
  particleStyle = 'leaves',
  particleCount = 12,
  streakIntensity = 0.45,
  glitchOffsetPx = 0,
}) => {
  const sec = frame / Math.max(1, fps);
  const travelSec = windTravelSec ?? sec;

  const hasMultiFrames = Boolean(framePaths && framePaths.length >= 2);
  const activeSrc = hasMultiFrames
    ? framePaths![
        pickWindFrameIndex({
          sec,
          frameCount: framePaths!.length,
          mode: rhythmMode,
          cycleFps,
          pingPong,
          gustTimesSec,
          calmIntroSec,
          restingFloorIndex,
          intensity: windIntensity,
        })
      ]
    : src;

  // 60 fps 确定性风迹线（随风势强度从 5 条扩展至最多 10 条）
  const streakCount = Math.min(10, Math.max(5, Math.round(5 + Math.max(0, windIntensity - 1) * 5)));
  const pulseBoost = 1 + Math.max(0, beatPulse) * 0.45;
  const streaks = Array.from({ length: streakCount }, (_, i) => {
    const period = 2400;
    const speed = 460 + (i % 4) * 140;
    const x = ((i * 390 + travelSec * speed) % period) - 360;
    const y = 90 + ((i * 193) % (HEIGHT - 180));
    const len = (180 + (i % 3) * 95) * (0.9 + 0.18 * Math.min(2, windIntensity));
    return {
      x,
      y,
      len,
      opacity: Math.min(0.85, (0.14 + (i % 2) * 0.08) * streakIntensity * pulseBoost),
    };
  });

  // 60 fps 确定性漂浮草叶 / 星尘微粒
  const particles = Array.from({ length: particleCount }, (_, i) => {
    const speedX = 240 + (i % 5) * 75;
    const x = ((i * 217 + travelSec * speedX) % (WIDTH + 220)) - 110;
    const baseY = 110 + ((i * 173) % (HEIGHT - 220));
    const y = baseY + Math.sin(travelSec * (2.2 + (i % 4) * 0.5) + i) * 28;
    const rot = (travelSec * (45 + (i % 4) * 25) + i * 37) % 360;
    const scale = 0.7 + (i % 4) * 0.22;
    return { x, y, rot, scale, idx: i };
  });

  const useSubtleSway = subtleHairSway && !hasMultiFrames;
  const swayAngleDeg = useSubtleSway
    ? Math.sin(travelSec * 1.45) * 0.85
    : 0;
  const swayY = useSubtleSway
    ? Math.cos(travelSec * 1.15) * 2.2
    : 0;
  const staticMask = useSubtleSway
    ? 'radial-gradient(ellipse 20% 24% at 37% 43%, rgba(0,0,0,0) 42%, rgba(0,0,0,1) 92%)'
    : undefined;
  const hairMask = useSubtleSway
    ? 'radial-gradient(ellipse 20% 24% at 37% 43%, rgba(0,0,0,1) 42%, rgba(0,0,0,0) 92%)'
    : undefined;

  // 呼吸起伏微动（消除停留超过 3 秒静帧的“壁纸定格感”）
  const breathScale = 1 + Math.sin(sec * 1.55) * 0.0065;
  const breathY = Math.sin(sec * 1.55 - 0.5) * 2.2;

  // 14 颗极淡的漂浮空气纸尘微光点，改善大面积留白质感
  const airDust = Array.from({ length: 14 }, (_, i) => {
    const dx = ((i * 197 + travelSec * (28 + (i % 4) * 14)) % (WIDTH + 120)) - 60;
    const dy =
      ((i * 139 + 180 + Math.sin(travelSec * 0.8 + i) * 32 - travelSec * (12 + (i % 3) * 6)) %
        HEIGHT +
        HEIGHT) %
      HEIGHT;
    const r = 1.6 + (i % 3) * 1.1;
    const alpha = 0.14 + 0.18 * (0.5 + 0.5 * Math.sin(sec * 1.8 + i * 1.1));
    return { dx, dy, r, alpha, idx: i };
  });

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* 纯净原画层（叠加呼吸起伏微动，保持 100% 锐利手书线条） */}
      <Img
        src={staticFile(activeSrc)}
        style={{
          position: 'absolute',
          inset: 0,
          width: WIDTH,
          height: HEIGHT,
          objectFit: 'cover',
          mixBlendMode: 'multiply',
          WebkitMaskImage: staticMask,
          maskImage: staticMask,
          transformOrigin: '50% 62%',
          transform: `translate(${glitchOffsetPx}px, ${breathY.toFixed(2)}px) scale(${breathScale.toFixed(4)})`,
          display: 'block',
        }}
      />

      {/* 可选的局部悬空发尾柔动层（互补遮罩，零重影、五官与身体 100% 纹丝不动） */}
      {useSubtleSway && (
        <Img
          src={staticFile(activeSrc)}
          style={{
            position: 'absolute',
            inset: 0,
            width: WIDTH,
            height: HEIGHT,
            objectFit: 'cover',
            mixBlendMode: 'multiply',
            WebkitMaskImage: hairMask,
            maskImage: hairMask,
            transformOrigin: '500px 440px',
            transform: `translate(${glitchOffsetPx}px, ${(swayY + breathY).toFixed(2)}px) rotate(${swayAngleDeg.toFixed(3)}deg) scale(${breathScale.toFixed(4)})`,
            display: 'block',
          }}
        />
      )}

      {/* 上层 60 fps 动态风迹线、空气纸尘与漂浮草叶/星尘粒子 */}
      <svg
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        style={{
          position: 'absolute',
          inset: 0,
          width: WIDTH,
          height: HEIGHT,
          display: 'block',
          pointerEvents: 'none',
        }}
      >
        {airDust.map((d) => (
          <circle
            key={`dust-${d.idx}`}
            cx={d.dx}
            cy={d.dy}
            r={d.r}
            fill={d.idx % 4 === 0 ? PALETTE.amberGold : PALETTE.charcoal}
            opacity={d.alpha}
          />
        ))}
        <g
          transform={
            particleStyle === 'sparks' ? 'rotate(-14 960 540)' : 'rotate(-4 960 540)'
          }
        >
          {streaks.map((s, idx) => (
            <path
              key={idx}
              d={`M ${s.x} ${s.y} Q ${s.x + s.len * 0.5} ${s.y - 10} ${s.x + s.len} ${s.y}`}
              fill="none"
              stroke={PALETTE.charcoal}
              strokeWidth={particleStyle === 'sparks' ? 2.1 : 1.6}
              strokeLinecap="round"
              opacity={s.opacity}
            />
          ))}
        </g>

        {particles.map((p) =>
          particleStyle === 'leaves' ? (
            <g
              key={p.idx}
              transform={`translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)}) scale(${p.scale})`}
              opacity={0.42}
            >
              <path
                d="M -10 0 Q 0 -6 10 0 Q 0 5 -10 0 Z"
                fill={PALETTE.charcoal}
              />
            </g>
          ) : (
            <g
              key={p.idx}
              transform={`translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)}) scale(${p.scale})`}
              opacity={0.48}
            >
              <path
                d="M 0 -8 L 2 -2 L 8 0 L 2 2 L 0 8 L -2 2 L -8 0 L -2 -2 Z"
                fill={p.idx % 3 === 0 ? PALETTE.amberGold : PALETTE.charcoal}
              />
            </g>
          ),
        )}
      </svg>
    </AbsoluteFill>
  );
};
