import React from 'react';
import { AbsoluteFill } from 'remotion';

export interface VirtualCameraProps {
  frame: number;
  fps: number;
  zoom?: number;
  panX?: number;
  panY?: number;
  rotateDeg?: number;
  /** 确定性震动强度 0–1 */
  shakeIntensity?: number;
  /** 是否处于短促反色瞬间 */
  invertActive?: boolean;
  originX?: number;
  originY?: number;
  children: React.ReactNode;
}

export const VirtualCamera: React.FC<VirtualCameraProps> = ({
  frame,
  fps,
  zoom = 1,
  panX = 0,
  panY = 0,
  rotateDeg = 0,
  shakeIntensity = 0,
  invertActive = false,
  originX = 0.5,
  originY = 0.5,
  children,
}) => {
  const sec = frame / Math.max(1, fps);
  // 确定性高频微震（不使用 Math.random）
  const amp = Math.max(0, shakeIntensity) * 14;
  const shakeX = amp > 0 ? Math.sin(sec * 58) * amp : 0;
  const shakeY = amp > 0 ? Math.cos(sec * 73) * amp * 0.7 : 0;

  const tx = panX + shakeX;
  const ty = panY + shakeY;

  const hasTransform =
    Math.abs(zoom - 1) > 1e-4 ||
    Math.abs(tx) > 1e-2 ||
    Math.abs(ty) > 1e-2 ||
    Math.abs(rotateDeg) > 1e-3;

  return (
    <AbsoluteFill
      style={{
        transform: hasTransform ? `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) rotate(${rotateDeg.toFixed(3)}deg) scale(${zoom.toFixed(4)})` : undefined,
        transformOrigin: `${originX * 100}% ${originY * 100}%`,
        filter: invertActive ? 'invert(1)' : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
