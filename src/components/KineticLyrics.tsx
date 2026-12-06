import React from 'react';
import { useHandwritingFonts } from '../lib/fonts';
import {
  computeCharBounceTransforms,
  resolveLyricRenderItems,
  type ExitStyleResolver,
  type LayoutResolver,
  type LyricLayoutKey,
} from '../lib/lyrics';
import { PALETTE } from '../theme/palette';
import type { TimelineLyric } from '../types/timeline';

export type HandwritingPreset = 'yozai' | 'kuaile' | 'wenkai' | 'brush';

export interface KineticLyricsProps {
  lyrics: TimelineLyric[];
  sec: number;
  sceneLayout?: LayoutResolver;
  exitStyle?: ExitStyleResolver;
  slopeAngleDeg?: number;
  handwritingPreset?: HandwritingPreset;
  accentColor?: string;
  inverted?: boolean;
}

const LAYOUT_STYLES: Record<LyricLayoutKey, React.CSSProperties> = {
  'right-center': {
    left: 860,
    right: 100,
    top: 430,
    textAlign: 'left',
  },
  'top-right': {
    left: 680,
    right: 100,
    top: 125,
    textAlign: 'right',
  },
  'bottom-left': {
    left: 100,
    right: 820,
    bottom: 92,
    textAlign: 'left',
  },
  'bottom-center': {
    left: 140,
    right: 140,
    bottom: 68,
    textAlign: 'center',
  },
  'bottom-right': {
    left: 860,
    right: 88,
    bottom: 132,
    textAlign: 'right',
  },
  'top-left': {
    left: 96,
    right: 860,
    top: 105,
    textAlign: 'left',
  },
};

export const KineticLyrics: React.FC<KineticLyricsProps> = ({
  lyrics,
  sec,
  sceneLayout = 'bottom-center',
  exitStyle = 'fade-stop',
  slopeAngleDeg = 16,
  handwritingPreset = 'yozai',
  accentColor = PALETTE.charcoal,
  inverted = false,
}) => {
  const items = resolveLyricRenderItems(
    lyrics,
    sec,
    sceneLayout,
    exitStyle,
    slopeAngleDeg,
  );
  const visibleText = items
    .map((it) => `${it.lyric.jp}${it.lyric.zh}`)
    .join('');

  useHandwritingFonts(visibleText);

  if (items.length === 0) {
    return null;
  }

  const mainColor = inverted ? PALETTE.paper : '#1C1A18';
  const subColor = inverted ? '#D8D4CC' : '#2C2925';
  const strokeColor = inverted
    ? 'rgba(20, 20, 20, 0.92)'
    : 'rgba(246, 243, 238, 0.96)';
  const halo = inverted
    ? '0 0 6px rgba(20,20,20,0.9), 0 2px 10px rgba(20,20,20,0.85)'
    : '0 0 6px rgba(246,243,238,0.95), 0 2px 10px rgba(246,243,238,0.9)';
  const jpFontFamily =
    "'RollingJpHand', 'Yozai', 'LXGW WenKai', 'Yu Mincho', 'Meiryo', serif";

  let zhFontFamily = "'Yozai', 'LXGW WenKai', 'STKaiti', 'KaiTi', serif";
  let zhFontSize = 48;
  let zhLetterSpacing = '0.06em';
  if (handwritingPreset === 'kuaile') {
    zhFontFamily = "'ZCOOL KuaiLe', 'Yozai', 'LXGW WenKai', serif";
    zhFontSize = 48;
    zhLetterSpacing = '0.07em';
  } else if (handwritingPreset === 'wenkai') {
    zhFontFamily = "'LXGW WenKai', 'STKaiti', 'KaiTi', serif";
    zhFontSize = 48;
  } else if (handwritingPreset === 'brush') {
    zhFontFamily =
      "'RollingZhBrush', 'LXGW WenKai', 'STKaiti', 'KaiTi', serif";
    zhFontSize = 54;
  }

  return (
    <>
      {items.map((item) => {
        const boxStyle = LAYOUT_STYLES[item.layout];
        const hasMotion =
          item.translateX !== 0 ||
          item.translateY !== 0 ||
          item.rotateDeg !== 0;

        const isReadingOrEntering =
          item.phase === 'entering' || item.phase === 'reading';
        const resolvedExit =
          item.lyric.exitStyle ??
          (typeof exitStyle === 'function'
            ? exitStyle(item.lyric.startSec)
            : exitStyle);
        const softBounce = resolvedExit === 'fade-stop';

        const hasJpTimes =
          isReadingOrEntering &&
          Boolean(item.lyric.jpCharTimesSec && item.lyric.jpCharTimesSec.length > 0);
        const hasZhTimes =
          isReadingOrEntering &&
          Boolean(item.lyric.zhCharTimesSec && item.lyric.zhCharTimesSec.length > 0);

        const jpTransforms = hasJpTimes && item.lyric.jp
          ? computeCharBounceTransforms(
              item.lyric.jp,
              item.lyric.startSec,
              item.lyric.endSec,
              sec,
              {
                charTimesSec: item.lyric.jpCharTimesSec,
                soft: softBounce,
              },
            )
          : [];
        const zhTransforms = hasZhTimes && item.lyric.zh
          ? computeCharBounceTransforms(
              item.lyric.zh,
              item.lyric.startSec,
              item.lyric.endSec,
              sec,
              {
                charTimesSec: item.lyric.zhCharTimesSec,
                soft: softBounce,
              },
            )
          : [];

        return (
          <div
            key={item.key}
            style={{
              position: 'absolute',
              ...boxStyle,
              opacity: item.opacity,
              transformOrigin: 'left center',
              transform: hasMotion
                ? `translate(${item.translateX.toFixed(1)}px, ${item.translateY.toFixed(1)}px) rotate(${item.rotateDeg.toFixed(2)}deg)`
                : undefined,
              pointerEvents: 'none',
            }}
          >
            {item.lyric.jp && (
              <div
                style={{
                  fontFamily: jpFontFamily,
                  fontSize: 36,
                  lineHeight: 1.32,
                  color: subColor,
                  letterSpacing: '0.05em',
                  marginBottom: 8,
                  WebkitTextStroke: `3.4px ${strokeColor}`,
                  paintOrder: 'stroke fill',
                  textShadow: halo,
                }}
              >
                {hasJpTimes
                  ? jpTransforms.map((ct, idx) => {
                      const displayChar = ct.char === ' ' ? '\u00A0' : ct.char;
                      if (!ct.active) {
                        return <span key={idx}>{displayChar}</span>;
                      }
                      return (
                        <span
                          key={idx}
                          style={{
                            display: 'inline-block',
                            transform: `translateY(${ct.translateY.toFixed(2)}px) scale(${ct.scale.toFixed(3)}) rotate(${ct.rotateDeg.toFixed(2)}deg)`,
                          }}
                        >
                          {displayChar}
                        </span>
                      );
                    })
                  : item.lyric.jp}
              </div>
            )}
            {item.lyric.zh && (
              <div
                style={{
                  fontFamily: zhFontFamily,
                  fontSize: zhFontSize,
                  lineHeight: 1.24,
                  fontWeight: 400,
                  color: mainColor,
                  letterSpacing: zhLetterSpacing,
                  WebkitTextStroke: `4px ${strokeColor}`,
                  paintOrder: 'stroke fill',
                  textShadow: halo,
                }}
              >
                {hasZhTimes
                  ? zhTransforms.map((ct, idx) => {
                      const displayChar = ct.char === ' ' ? '\u00A0' : ct.char;
                      if (!ct.active) {
                        return <span key={idx}>{displayChar}</span>;
                      }
                      return (
                        <span
                          key={idx}
                          style={{
                            display: 'inline-block',
                            transform: `translateY(${ct.translateY.toFixed(2)}px) scale(${ct.scale.toFixed(3)}) rotate(${ct.rotateDeg.toFixed(2)}deg)`,
                          }}
                        >
                          {displayChar}
                        </span>
                      );
                    })
                  : item.lyric.zh}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};
