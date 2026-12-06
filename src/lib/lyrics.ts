import type { TimelineLyric } from '../types/timeline.ts';

export type LyricLayoutKey =
  | 'right-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'top-left';

export type LyricExitStyle = 'breeze' | 'roll-slope' | 'fade-stop';

export interface ResolvedLyricItem {
  key: string;
  lyric: TimelineLyric;
  layout: LyricLayoutKey;
  phase: 'entering' | 'reading' | 'exiting';
  opacity: number;
  translateX: number;
  translateY: number;
  rotateDeg: number;
}

export interface CharBounceTransform {
  char: string;
  translateY: number;
  scale: number;
  rotateDeg: number;
  active: boolean;
}

const NON_BOUNCE_CHAR_RE = /^[\s，。、！？：；「」『』（）(),.!?:;・—\-…~～]$/;

export function computeCharBounceTransforms(
  text: string,
  _startSec: number,
  _endSec: number,
  sec: number,
  options?: { charTimesSec?: number[]; soft?: boolean },
): CharBounceTransform[] {
  const chars = Array.from(text);
  if (chars.length === 0) return [];

  const customTimes = options?.charTimesSec;
  // 缺打点时严格保持静态显示，绝不回退到按句长等间距均分
  if (!customTimes || customTimes.length === 0) {
    return chars.map((ch) => ({
      char: ch,
      translateY: 0,
      scale: 1,
      rotateDeg: 0,
      active: false,
    }));
  }

  const jumpIndices: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (!NON_BOUNCE_CHAR_RE.test(chars[i])) {
      jumpIndices.push(i);
    }
  }

  const soft = Boolean(options?.soft);
  const bounceWindowSec = 0.26;

  const charStartMap = new Map<number, number>();
  const jumpOrderMap = new Map<number, number>();

  for (let j = 0; j < jumpIndices.length; j++) {
    const idx = jumpIndices[j];
    jumpOrderMap.set(idx, j);
    if (j < customTimes.length && Number.isFinite(customTimes[j])) {
      charStartMap.set(idx, customTimes[j]);
    }
  }

  return chars.map((ch, idx) => {
    const triggerSec = charStartMap.get(idx);
    if (triggerSec === undefined) {
      return { char: ch, translateY: 0, scale: 1, rotateDeg: 0, active: false };
    }
    const age = sec - triggerSec;
    if (age < 0 || age >= bounceWindowSec) {
      return { char: ch, translateY: 0, scale: 1, rotateDeg: 0, active: false };
    }
    const p = age / bounceWindowSec;
    const wave = Math.sin(p * Math.PI) * Math.pow(1 - p, 0.55);
    const jOrder = jumpOrderMap.get(idx) ?? idx;
    const dir = jOrder % 2 === 0 ? -1 : 1;

    return {
      char: ch,
      translateY: -wave * (soft ? 5.5 : 11),
      scale: 1 + wave * (soft ? 0.045 : 0.09),
      rotateDeg: Math.sin(p * Math.PI) * dir * (soft ? 1.6 : 3.5),
      active: true,
    };
  });
}

const VALID_LAYOUTS = new Set<LyricLayoutKey>([
  'right-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
  'top-left',
]);

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function normalizeLyricLayout(
  raw: string | undefined,
  fallback: LyricLayoutKey,
): LyricLayoutKey {
  if (!raw) return fallback;
  if (raw === 'bottom') return 'bottom-center';
  if (VALID_LAYOUTS.has(raw as LyricLayoutKey)) {
    return raw as LyricLayoutKey;
  }
  return fallback;
}

export type LayoutResolver =
  | LyricLayoutKey
  | ((lyricStartSec: number) => LyricLayoutKey);

export type ExitStyleResolver =
  | LyricExitStyle
  | ((lyricStartSec: number) => LyricExitStyle);

function resolveItemLayout(
  lyric: TimelineLyric,
  defaultLayout: LayoutResolver,
): LyricLayoutKey {
  const fallback =
    typeof defaultLayout === 'function'
      ? defaultLayout(lyric.startSec)
      : defaultLayout;
  return normalizeLyricLayout(lyric.layout, fallback);
}

function resolveItemExitStyle(
  lyric: TimelineLyric,
  defaultExitStyle: ExitStyleResolver,
): LyricExitStyle {
  if (lyric.exitStyle) return lyric.exitStyle;
  return typeof defaultExitStyle === 'function'
    ? defaultExitStyle(lyric.startSec)
    : defaultExitStyle;
}

export function resolveLyricRenderItems(
  lyrics: TimelineLyric[],
  sec: number,
  defaultLayout: LayoutResolver,
  exitStyle: ExitStyleResolver,
  slopeAngleDeg = 16,
): ResolvedLyricItem[] {
  const nonEmpty = lyrics.filter((l) => Boolean(l.jp || l.zh));
  if (nonEmpty.length === 0) return [];

  const items: ResolvedLyricItem[] = [];

  // 1. 正在阅读的当前句（入场后严格水平静止）
  let currentIdx = -1;
  for (let i = 0; i < nonEmpty.length; i++) {
    const l = nonEmpty[i];
    if (sec >= l.startSec && sec < l.endSec) {
      currentIdx = i;
      break;
    }
  }

  // 2. 刚读完的旧句（用于读完后退场；一旦到下一句 startSec 立即停止渲染，严格零叠字）
  let prevIdx = -1;
  if (currentIdx === -1) {
    for (let i = nonEmpty.length - 1; i >= 0; i--) {
      if (nonEmpty[i].endSec <= sec) {
        prevIdx = i;
        break;
      }
    }
  }

  if (prevIdx >= 0) {
    const prev = nonEmpty[prevIdx];
    const next = nonEmpty[prevIdx + 1];
    const gap = next ? Math.max(0, next.startSec - prev.endSec) : 99;
    const age = sec - prev.endSec;

    if (!next || sec < next.startSec) {
      // 同一条字幕从出现到退场始终锁定自身的锚点与退场方式，绝不因跨镜而跳位
      const layout = resolveItemLayout(prev, defaultLayout);
      const itemExitStyle = resolveItemExitStyle(prev, exitStyle);
      const key = `lyric-${prev.startSec}-${prev.endSec}`;

      if (itemExitStyle === 'fade-stop') {
        const exitDur = next ? Math.min(0.65, gap * 0.9) : 0.75;
        if (exitDur > 0.04 && age < exitDur) {
          const t = clamp01(age / exitDur);
          items.push({
            key,
            lyric: prev,
            layout,
            phase: 'exiting',
            opacity: 1 - Math.pow(t, 1.3),
            translateX: 0,
            translateY: 0,
            rotateDeg: 0,
          });
        }
      } else if (itemExitStyle === 'breeze') {
        if (gap < 0.14) {
          const exitDur = Math.min(0.12, gap * 0.85);
          if (exitDur > 0.02 && age < exitDur) {
            const t = clamp01(age / exitDur);
            items.push({
              key,
              lyric: prev,
              layout,
              phase: 'exiting',
              opacity: 1 - Math.pow(t, 1.3),
              translateX: 0,
              translateY: 0,
              rotateDeg: 0,
            });
          }
        } else {
          const exitDur = Math.min(0.38, gap * 0.9);
          if (age < exitDur) {
            const t = clamp01(age / exitDur);
            const ease = t * t;
            items.push({
              key,
              lyric: prev,
              layout,
              phase: 'exiting',
              opacity: 1 - Math.pow(t, 1.4),
              translateX: ease * 36,
              translateY: ease * 6,
              rotateDeg: ease * 2.5,
            });
          }
        }
      } else {
        // roll-slope: 句间空余 >= 0.25s 才沿 16° 斜坡掀起后加速滚走；不足则降级短淡出或直接切句
        if (gap >= 0.08 && gap < 0.25) {
          const exitDur = Math.min(0.16, gap * 0.8);
          if (age < exitDur) {
            const t = clamp01(age / exitDur);
            items.push({
              key,
              lyric: prev,
              layout,
              phase: 'exiting',
              opacity: 1 - Math.pow(t, 1.3),
              translateX: 0,
              translateY: 0,
              rotateDeg: 0,
            });
          }
        } else if (gap >= 0.25) {
          const exitDur = Math.min(0.38, gap * 0.88);
          if (age < exitDur) {
            const t = clamp01(age / exitDur);
            const ease = Math.pow(t, 2.2);
            const rad = (slopeAngleDeg * Math.PI) / 180;
            const dist = ease * 380;
            const liftY = -Math.sin(Math.min(1, t * 1.45) * Math.PI) * 24;
            items.push({
              key,
              lyric: prev,
              layout,
              phase: 'exiting',
              opacity: 1 - Math.pow(t, 1.75),
              translateX: dist * Math.cos(rad),
              translateY: dist * Math.sin(rad) + liftY,
              rotateDeg: ease * (slopeAngleDeg + 24),
            });
          }
        }
      }
    }
  }

  if (currentIdx >= 0) {
    const cur = nonEmpty[currentIdx];
    const dur = Math.max(0.01, cur.endSec - cur.startSec);
    const fadeInDur = dur < 0.25 ? 0.06 : 0.1;
    const age = sec - cur.startSec;
    const opacity = clamp01(age / fadeInDur);
    items.push({
      key: `lyric-${cur.startSec}-${cur.endSec}`,
      lyric: cur,
      layout: resolveItemLayout(cur, defaultLayout),
      phase: opacity < 1 ? 'entering' : 'reading',
      opacity,
      translateX: 0,
      translateY: 0,
      rotateDeg: 0,
    });
  }

  return items;
}
