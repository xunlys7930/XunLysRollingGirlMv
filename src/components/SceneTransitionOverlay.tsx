import React from 'react';
import { AbsoluteFill } from 'remotion';
import { PALETTE } from '../theme/palette';

export interface SceneTransitionItem {
  timeSec: number;
  durationSec: number;
  style: 'slope-wipe' | 'paper-flash' | 'soft-dissolve';
  angleDeg?: number;
}

export interface SceneTransitionOverlayProps {
  sec: number;
  transitions: SceneTransitionItem[];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export const SceneTransitionOverlay: React.FC<SceneTransitionOverlayProps> = ({
  sec,
  transitions,
}) => {
  const active = transitions.filter((tr) => {
    const half = tr.durationSec * 0.5;
    return sec >= tr.timeSec - half && sec <= tr.timeSec + half;
  });

  if (active.length === 0) {
    return null;
  }

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      {active.map((tr) => {
        const half = Math.max(0.05, tr.durationSec * 0.5);
        // u in [-1, 1], 0 为精确转场切换点
        const u = (sec - tr.timeSec) / half;
        // 钟形包络，切换点处达到峰值 1
        const bell = clamp01(1 - Math.abs(u));
        const smoothBell = bell * bell * (3 - 2 * bell);
        const angle = tr.angleDeg ?? 16;

        if (tr.style === 'soft-dissolve') {
          return (
            <AbsoluteFill
              key={`${tr.style}-${tr.timeSec}`}
              style={{
                backgroundColor: PALETTE.paper,
                opacity: smoothBell * 0.88,
              }}
            />
          );
        }

        if (tr.style === 'paper-flash') {
          const wipeX = u * 1650;
          return (
            <React.Fragment key={`${tr.style}-${tr.timeSec}`}>
              <AbsoluteFill
                style={{
                  backgroundColor: PALETTE.paper,
                  opacity: smoothBell * 0.92,
                }}
              />
              <svg
                width="1920"
                height="1080"
                viewBox="0 0 1920 1080"
                style={{ position: 'absolute', inset: 0 }}
              >
                <g transform={`rotate(${angle} 960 540)`}>
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <line
                      key={idx}
                      x1={wipeX - 420 + idx * 140}
                      y1={160 + idx * 190}
                      x2={wipeX + 560 + idx * 140}
                      y2={160 + idx * 190}
                      stroke={PALETTE.ink}
                      strokeWidth={idx % 2 === 0 ? 5 : 2.5}
                      strokeLinecap="round"
                      opacity={smoothBell * 0.45}
                    />
                  ))}
                </g>
              </svg>
            </React.Fragment>
          );
        }

        // 'slope-wipe'：斜向笔触速写条带掠过屏幕 + 短暂暖纸白遮罩过门
        const sweepX = 960 + u * 2350;
        return (
          <React.Fragment key={`${tr.style}-${tr.timeSec}`}>
            <AbsoluteFill
              style={{
                backgroundColor: PALETTE.paper,
                opacity: Math.pow(smoothBell, 1.4) * 0.84,
              }}
            />
            <svg
              width="1920"
              height="1080"
              viewBox="0 0 1920 1080"
              style={{ position: 'absolute', inset: 0 }}
            >
              <g transform={`rotate(${angle} 960 540)`}>
                <rect
                  x={sweepX - 380}
                  y={-400}
                  width={260}
                  height={1900}
                  fill={PALETTE.paper}
                  opacity={0.92}
                />
                <rect
                  x={sweepX - 110}
                  y={-400}
                  width={34}
                  height={1900}
                  fill={PALETTE.ink}
                  opacity={0.82 * smoothBell}
                />
                <rect
                  x={sweepX - 45}
                  y={-400}
                  width={12}
                  height={1900}
                  fill={PALETTE.charcoal}
                  opacity={0.55 * smoothBell}
                />
              </g>
            </svg>
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
