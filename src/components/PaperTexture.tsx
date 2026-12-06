import React, { useId } from 'react';
import { AbsoluteFill } from 'remotion';
import { PALETTE } from '../theme/palette';

export interface PaperTextureProps {
  /** 固定随机种子，避免逐帧闪烁 */
  seed?: number;
  /** 纸纹透明度，保持轻柔以免盖住铅笔线 */
  grainOpacity?: number;
  /** 边缘暗角强度 */
  vignetteOpacity?: number;
}

export const PaperTexture: React.FC<PaperTextureProps> = ({
  seed = 19,
  grainOpacity = 0.055,
  vignetteOpacity = 0.08,
}) => {
  const rawId = useId();
  const filterId = `paper-grain-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: PALETTE.paper,
        pointerEvents: 'none',
      }}
    >
      <svg
        width="1920"
        height="1080"
        viewBox="0 0 1920 1080"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: grainOpacity,
        }}
      >
        <defs>
          <filter id={filterId} x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.72"
              numOctaves={3}
              seed={seed}
              result="noise"
            />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0.25  0 0 0 0 0.22  0 0 0 0 0.18  0 0 0 0.9 0"
              in="noise"
            />
          </filter>
        </defs>
        <rect width="1920" height="1080" filter={`url(#${filterId})`} />
      </svg>

      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(ellipse at center, rgba(20,20,20,0) 62%, rgba(20,20,20,${vignetteOpacity}) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};
