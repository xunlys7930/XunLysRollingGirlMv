export type WindRhythmMode = 'gust' | 'pingpong';

export interface PickWindFrameParams {
  sec: number;
  frameCount: number;
  mode?: WindRhythmMode;
  cycleFps?: number;
  pingPong?: boolean;
  gustTimesSec?: number[];
  calmIntroSec?: number;
  restingFloorIndex?: number;
  intensity?: number;
}

export interface WindSpeedSegment {
  startSec: number;
  speed: number;
}

export function integrateWindTravel(
  sec: number,
  segments: WindSpeedSegment[],
): number {
  if (sec <= 0 || segments.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (sec <= seg.startSec) break;
    const nextStart =
      i + 1 < segments.length ? segments[i + 1].startSec : sec;
    const segEnd = Math.min(sec, nextStart);
    if (segEnd > seg.startSec) {
      total += (segEnd - seg.startSec) * Math.max(0, seg.speed);
    }
  }
  return total;
}

const BREATH_SEGMENTS_SEC = [
  0.64,
  0.22,
  0.92,
  0.18,
  0.24,
  0.42,
  1.08,
  0.20,
  0.34,
  0.78,
] as const;

const BREATH_CYCLE_TOTAL_SEC = BREATH_SEGMENTS_SEC.reduce(
  (acc, v) => acc + v,
  0,
);

function pickPingPongIndex(
  step: number,
  count: number,
  pingPong: boolean,
): number {
  if (count <= 1) return 0;
  if (!pingPong || count === 2) {
    return ((step % count) + count) % count;
  }
  const period = count * 2 - 2;
  const pos = ((step % period) + period) % period;
  return pos < count ? pos : period - pos;
}

function sweepUpDown(
  progress01: number,
  floorIdx: number,
  maxIdx: number,
): number {
  const span = maxIdx - floorIdx;
  if (span <= 0) return floorIdx;
  const totalSlots = span * 2;
  const slot = Math.min(
    totalSlots - 1,
    Math.max(0, Math.floor(progress01 * (totalSlots + 1))),
  );
  const offset = slot <= span ? slot : totalSlots - slot;
  return floorIdx + Math.min(span, Math.max(0, offset));
}

export function pickWindFrameIndex({
  sec,
  frameCount,
  mode = 'gust',
  cycleFps = 5,
  pingPong = true,
  gustTimesSec = [],
  calmIntroSec = 0,
  restingFloorIndex = 0,
  intensity = 1,
}: PickWindFrameParams): number {
  if (frameCount <= 1) return 0;
  const safeSec = Math.max(0, sec);
  const safeIntensity = Math.min(2.5, Math.max(0.5, intensity));
  const safeFps = Math.max(1, cycleFps * (0.85 + 0.15 * safeIntensity));

  if (mode === 'pingpong') {
    const step = Math.floor(safeSec * safeFps);
    return pickPingPongIndex(step, frameCount, pingPong);
  }

  if (calmIntroSec > 0 && safeSec < calmIntroSec) {
    return 0;
  }

  const floorIdx = Math.min(Math.max(0, restingFloorIndex), frameCount - 1);
  const maxIdx = frameCount - 1;
  if (floorIdx >= maxIdx) {
    return maxIdx;
  }

  const span = maxIdx - floorIdx;
  const stepSec = 1 / safeFps;
  const gustDuration = Math.max(0.45, (span * 2 + 1) * stepSec);

  for (const gt of gustTimesSec) {
    const age = safeSec - gt;
    if (age >= 0 && age < gustDuration) {
      return sweepUpDown(age / gustDuration, floorIdx, maxIdx);
    }
  }

  // 当风强 > 1 时，压缩静息驻留时长、让发丝更频繁拂动
  const restScale = safeIntensity > 1 ? 1 / (1 + (safeIntensity - 1) * 0.85) : 1;
  const scaledSegments = BREATH_SEGMENTS_SEC.map((d, idx) =>
    idx % 2 === 0 ? d * restScale : d,
  );
  const scaledTotal = scaledSegments.reduce((acc, v) => acc + v, 0);

  const t = Math.max(0, safeSec - calmIntroSec);
  const cyclePos = t % scaledTotal;

  let acc = 0;
  for (let i = 0; i < scaledSegments.length; i++) {
    const segDur = scaledSegments[i];
    if (cyclePos < acc + segDur || i === scaledSegments.length - 1) {
      // 偶数静息段停在 floorIdx；奇数拂风段掠过波浪帧
      if (i % 2 === 0) {
        return floorIdx;
      }
      const localProgress = Math.min(0.9999, Math.max(0, (cyclePos - acc) / segDur));
      if (span === 1) {
        return maxIdx;
      }
      if (segDur <= stepSec * 1.4) {
        return floorIdx + 1;
      }
      return sweepUpDown(localProgress, floorIdx + 1, maxIdx);
    }
    acc += segDur;
  }

  return floorIdx;
}
