import React, { useMemo } from 'react';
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
  // 将 SVG 噪点滤镜封装为 256×256 的 Data URI 静态纹理块并平铺，
  // 避免每帧对 2760×1720 大画布重算 feTurbulence，同时保持完全一致的纸纹质感
  const grainDataUri = useMemo(() => {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256' viewBox='0 0 256 256'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.72' numOctaves='3' seed='${seed}' result='n'/><feColorMatrix type='matrix' values='0 0 0 0 0.25 0 0 0 0 0.22 0 0 0 0 0.18 0 0 0 0.9 0' in='n'/></filter><rect width='256' height='256' filter='url(#g)'/></svg>`;
    return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  }, [seed]);

  return (
    <div
      style={{
        position: 'absolute',
        left: -420,
        top: -320,
        width: 2760,
        height: 1720,
        backgroundColor: PALETTE.paper,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: grainDataUri,
          backgroundRepeat: 'repeat',
          backgroundSize: '256px 256px',
          opacity: grainOpacity,
        }}
      />

      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(ellipse at center, rgba(20,20,20,0) 56%, rgba(20,20,20,${vignetteOpacity}) 100%)`,
        }}
      />
    </div>
  );
};
