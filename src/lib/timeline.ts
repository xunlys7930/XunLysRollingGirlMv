import type {
  TimelineAct,
  TimelineBeat,
  TimelineData,
  TimelineEvent,
  TimelineLyric,
  TimelineLyricCue,
} from '../types/timeline.ts';

export interface FrameRange {
  startFrame: number;
  endFrame: number;
  durationInFrames: number;
}

export interface ClipRange {
  clipStartSec: number;
  clipEndSec: number;
  startFrame: number;
  durationInFrames: number;
}

/**
 * 将绝对秒数换算为最接近的帧号。
 */
export function secToFrame(sec: number, fps: number): number {
  return Math.round(sec * fps);
}

/**
 * 将左闭右开时间区间 [startSec, endSec) 换算为帧区间。
 */
export function rangeToFrames(
  startSec: number,
  endSec: number,
  fps: number,
): FrameRange {
  const startFrame = secToFrame(startSec, fps);
  const endFrame = secToFrame(endSec, fps);
  return {
    startFrame,
    endFrame,
    durationInFrames: Math.max(0, endFrame - startFrame),
  };
}

/**
 * 将片段局部帧号换算为时间轴绝对秒数。
 */
export function frameToAbsoluteSec(
  frame: number,
  fps: number,
  offsetSec = 0,
): number {
  return offsetSec + frame / fps;
}

/**
 * 确定性分段速度积分：用于斜坡位移与翻滚圈数在减速阶段保持严格单调递增（绝不倒退）。
 */
export function integrateDeceleratedDistance(
  t: number,
  tStart: number,
  tDecelStart: number,
  tStop: number,
  baseSpeed: number,
  minSpeed = 0,
): number {
  if (t <= tStart) {
    return 0;
  }
  const constDur = Math.max(0, tDecelStart - tStart);
  if (t <= tDecelStart) {
    return baseSpeed * (t - tStart);
  }
  const distBeforeDecel = baseSpeed * constDur;
  const decelDur = Math.max(1e-6, tStop - tDecelStart);
  const u = Math.min(decelDur, t - tDecelStart);
  const accel = (baseSpeed - minSpeed) / decelDur;
  const decelDist = baseSpeed * u - 0.5 * accel * u * u;
  return distBeforeDecel + decelDist;
}

/**
 * 将高帧率（如 60 fps）帧号量化为目标低帧率（如 12 fps）步进帧号，
 * 以保留手书抽帧节奏。
 */
export function quantizeFrame(
  frame: number,
  compositionFps: number,
  targetFps: number,
): number {
  if (targetFps <= 0 || compositionFps <= 0) {
    return frame;
  }
  const step = compositionFps / targetFps;
  if (step <= 1) {
    return frame;
  }
  return Math.floor(frame / step) * step;
}

/**
 * 判断绝对秒数是否处于左闭右开区间 [startSec, endSec) 内。
 */
export function isInRangeSec(
  sec: number,
  startSec: number,
  endSec: number,
): boolean {
  return sec >= startSec && sec < endSec;
}

export function getEventByType(
  timeline: TimelineData,
  type: string,
): TimelineEvent | undefined {
  return timeline.events.find((ev) => ev.type === type);
}

export function getEventsByType(
  timeline: TimelineData,
  type: string,
): TimelineEvent[] {
  return timeline.events.filter((ev) => ev.type === type);
}

export function getActiveAct(
  timeline: TimelineData,
  sec: number,
): TimelineAct | undefined {
  return timeline.acts.find((act) => isInRangeSec(sec, act.startSec, act.endSec));
}

export function getActiveLyric(
  timeline: TimelineData,
  sec: number,
): TimelineLyric | undefined {
  return timeline.lyrics.find((lyric) =>
    isInRangeSec(sec, lyric.startSec, lyric.endSec),
  );
}

/**
 * 二分查找 timeSec <= sec 的最近拍点。
 */
export function getCurrentBeat(
  timeline: TimelineData,
  sec: number,
): TimelineBeat | undefined {
  const beats = timeline.beats;
  if (beats.length === 0 || sec < beats[0].timeSec) {
    return undefined;
  }
  let lo = 0;
  let hi = beats.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid].timeSec <= sec) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return beats[ans];
}

/**
 * 查找当前激活的叙事锚点（lyricCue）以及下一条锚点（用于灰模 HUD）。
 */
export function getActiveLyricCue(
  timeline: TimelineData,
  sec: number,
): { current?: TimelineLyricCue; next?: TimelineLyricCue } {
  const cues = timeline.lyricCues ?? [];
  if (cues.length === 0) {
    return {};
  }
  let currentIndex = -1;
  for (let i = 0; i < cues.length; i++) {
    if (cues[i].timeSec <= sec) {
      currentIndex = i;
    } else {
      break;
    }
  }
  return {
    current: currentIndex >= 0 ? cues[currentIndex] : undefined,
    next: currentIndex + 1 < cues.length ? cues[currentIndex + 1] : undefined,
  };
}

/**
 * 将片段的起止秒数安全地换算为合成帧范围。
 */
export function resolveClipRange(
  timeline: TimelineData,
  startSec: number,
  endSec?: number,
  fps?: number,
): ClipRange {
  const targetFps = fps ?? timeline.meta.referenceFps;
  const duration = Math.max(0, timeline.meta.durationSec);
  const clipStartSec = Math.max(0, Math.min(startSec, duration));
  const rawEnd = endSec ?? duration;
  const clipEndSec = Math.max(clipStartSec, Math.min(rawEnd, duration));
  const { startFrame, durationInFrames } = rangeToFrames(
    clipStartSec,
    clipEndSec,
    targetFps,
  );
  return {
    clipStartSec,
    clipEndSec,
    startFrame,
    durationInFrames: Math.max(1, durationInFrames),
  };
}

/**
 * 校验时间轴数据合法性，返回问题描述列表（空数组表示合法）。
 */
export function validateTimeline(timeline: TimelineData): string[] {
  const errors: string[] = [];
  const duration = timeline.meta.durationSec;

  if (!(duration > 0)) {
    errors.push('meta.durationSec 必须大于 0');
  }
  if (!(timeline.meta.referenceFps > 0)) {
    errors.push('meta.referenceFps 必须大于 0');
  }

  let prevActEnd = -Infinity;
  for (const act of timeline.acts) {
    if (act.startSec < 0 || act.endSec > duration) {
      errors.push(`act "${act.id}" 超出成片时长范围 [0, ${duration}]`);
    }
    if (act.startSec >= act.endSec) {
      errors.push(`act "${act.id}" 的 startSec 必须小于 endSec`);
    }
    if (act.startSec < prevActEnd) {
      errors.push(`act "${act.id}" 与前一个 act 存在重叠或未按时间排序`);
    }
    prevActEnd = act.endSec;
  }

  let prevEventTime = -Infinity;
  for (const ev of timeline.events) {
    if (ev.timeSec < 0 || ev.timeSec > duration) {
      errors.push(`event "${ev.id}" 的 timeSec 超出 [0, ${duration}]`);
    }
    if (ev.durationSec !== undefined) {
      if (ev.durationSec < 0) {
        errors.push(`event "${ev.id}" 的 durationSec 不能为负数`);
      }
      if (ev.timeSec + ev.durationSec > duration) {
        errors.push(`event "${ev.id}" 结束时间超出成片时长 ${duration}`);
      }
    }
    if (ev.timeSec < prevEventTime) {
      errors.push(`event "${ev.id}" 未按 timeSec 升序排列`);
    }
    prevEventTime = ev.timeSec;
  }

  for (const accent of timeline.accents) {
    if (accent.timeSec < 0 || accent.timeSec > duration) {
      errors.push(`accent "${accent.type}" 在 ${accent.timeSec}s 超出成片时长`);
    }
    if (accent.strength < 0 || accent.strength > 1) {
      errors.push(`accent "${accent.type}" 的 strength (${accent.strength}) 必须在 0–1 之间`);
    }
  }

  for (const lyric of timeline.lyrics) {
    if (lyric.startSec < 0 || lyric.endSec > duration) {
      errors.push(`lyric (${lyric.startSec}s–${lyric.endSec}s) 超出成片时长`);
    }
    if (lyric.startSec >= lyric.endSec) {
      errors.push(`lyric (${lyric.startSec}s–${lyric.endSec}s) startSec 必须小于 endSec`);
    }
  }

  return errors;
}
