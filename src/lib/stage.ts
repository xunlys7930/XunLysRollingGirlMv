export type SlopeStage = 1 | 2 | 3 | 4 | 5;

export interface SlopeStageWeights {
  stage: SlopeStage;
  cityOpacity: number;
  orbitOpacity: number;
  spectrumOpacity: number;
  gridOpacity: number;
  shardsOpacity: number;
  foregroundOpacity: number;
  doubleOrbit: boolean;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function ramp(sec: number, startSec: number, fadeSec = 1.2): number {
  return clamp01((sec - startSec) / Math.max(0.05, fadeSec));
}

export function resolveSlopeStage(sec: number): SlopeStageWeights {
  let stage: SlopeStage = 1;
  if (sec >= 167.2) {
    stage = 5;
  } else if (sec >= 147.75) {
    stage = 4;
  } else if (sec >= 108.35) {
    stage = 3;
  } else if (sec >= 78.95) {
    stage = 2;
  }

  // 167.2s–176.1s 减速收敛渐隐系数
  const decelFade =
    sec >= 167.2 ? 1 - clamp01((sec - 167.2) / 5.5) : 1;

  const r2 = ramp(sec, 78.95, 1.2);
  const r3 = ramp(sec, 108.35, 1.2);
  const r4 = ramp(sec, 147.75, 1.2);

  const cityOpacity = (0.9 - r3 * 0.2) * decelFade;
  const orbitOpacity = (r2 * 0.65 + r4 * 0.35) * decelFade;
  const spectrumOpacity = (r2 * 0.6 + r3 * 0.25 + r4 * 0.15) * decelFade;
  const gridOpacity = (r3 * 0.72 + r4 * 0.28) * decelFade;
  const shardsOpacity = (r3 * 0.65 + r4 * 0.35) * decelFade;
  const foregroundOpacity = (r2 * 0.6 + r4 * 0.4) * decelFade;

  return {
    stage,
    cityOpacity,
    orbitOpacity,
    spectrumOpacity,
    gridOpacity,
    shardsOpacity,
    foregroundOpacity,
    doubleOrbit: stage === 4,
  };
}

export function generateSlopeSpectrumBars(
  progressPx: number,
  beatPulse: number,
  count = 36,
): number[] {
  const pulse = Math.max(0, Math.min(1, beatPulse));
  const phase = progressPx * 0.018;
  const boost = 1 + pulse * 0.75;

  return Array.from({ length: count }, (_, idx) => {
    const u = idx / Math.max(1, count - 1);
    const w1 = 0.5 + 0.5 * Math.sin(u * 14 - phase);
    const w2 = 0.5 + 0.5 * Math.cos(u * 29 + phase * 1.45);
    const w3 = 0.5 + 0.5 * Math.sin(u * 7 - phase * 0.6);
    const raw = (0.14 + w1 * 0.32 + w2 * 0.24 + w3 * 0.16) * boost;
    return Math.max(0.08, Math.min(1.0, raw));
  });
}
