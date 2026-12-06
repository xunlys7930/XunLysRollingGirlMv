import React from 'react';
import { AbsoluteFill } from 'remotion';
import { useHandwritingFonts } from '../lib/fonts';
import { PALETTE } from '../theme/palette';

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/**
 * 1. 开场极简手绘片名（0.9s - 6.2s）
 * 在悬崖右侧留白区淡入，贝斯进场时随微风轻散消隐
 */
export const IntroTitleCard: React.FC<{ sec: number }> = ({ sec }) => {
  useHandwritingFonts('ローリンガールもう一回転がる');

  if (sec < 0.9 || sec > 6.2) return null;

  const fadeIn = easeOutCubic((sec - 0.9) / 1.1);
  const fadeOut = sec >= 5.3 ? 1 - clamp01((sec - 5.3) / 0.9) : 1;
  const opacity = fadeIn * fadeOut;
  if (opacity <= 0.01) return null;

  const driftX = sec >= 5.3 ? Math.pow(clamp01((sec - 5.3) / 0.9), 1.6) * 34 : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: 980,
        top: 380,
        opacity,
        transform: driftX > 0 ? `translateX(${driftX.toFixed(1)}px)` : undefined,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          fontFamily: "'RollingJpHand', 'Yozai', 'LXGW WenKai', serif",
          fontSize: 64,
          color: PALETTE.ink,
          letterSpacing: '0.08em',
          lineHeight: 1.2,
          textShadow: '0 0 12px rgba(242,239,233,0.9)',
        }}
      >
        Rolling Gemini
      </div>
      <div
        style={{
          width: 240,
          height: 1.5,
          marginTop: 14,
          marginBottom: 14,
          background: `linear-gradient(90deg, ${PALETTE.charcoal} 0%, rgba(74,72,68,0) 100%)`,
          opacity: 0.65,
        }}
      />
      <div
        style={{
          fontFamily: "'RollingJpHand', 'Yozai', serif",
          fontSize: 25,
          color: PALETTE.charcoal,
          letterSpacing: '0.12em',
        }}
      >
        ローリンガール (Rolling Girl)
      </div>
      <div
        style={{
          fontFamily: "'LXGW WenKai', 'Yozai', sans-serif",
          fontSize: 16,
          color: PALETTE.charcoal,
          letterSpacing: '0.12em',
          marginTop: 8,
          opacity: 0.62,
        }}
      >
        Original Music: wowaka
      </div>
    </div>
  );
};

interface ImpactCue {
  startSec: number;
  durationSec: number;
  text: string;
  scale: number;
}

const IMPACT_CUES: ImpactCue[] = [
  { startSec: 78.72, durationSec: 0.11, text: 'もう一回', scale: 1.0 },
  { startSec: 147.72, durationSec: 0.11, text: '転がる', scale: 1.08 },
  { startSec: 167.43, durationSec: 0.12, text: 'もう一回', scale: 0.96 },
];

/**
 * 2. 三次副歌爆发手书大字闪念冲击帧（仅持续 4–6 帧，约 0.11s）
 */
export const ImpactWordOverlay: React.FC<{
  sec: number;
  inverted?: boolean;
}> = ({ sec, inverted = false }) => {
  const active = IMPACT_CUES.find(
    (c) => sec >= c.startSec && sec < c.startSec + c.durationSec,
  );
  if (!active) return null;

  const p = clamp01((sec - active.startSec) / active.durationSec);
  const opacity = (1 - Math.pow(p, 0.85)) * 0.26;
  const scale = active.scale * (1.06 - p * 0.06);

  return (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          fontFamily: "'RollingJpHand', 'Yozai', serif",
          fontSize: 210,
          color: inverted ? PALETTE.paper : PALETTE.ink,
          letterSpacing: '0.08em',
          opacity,
          transform: `translate(110px, -70px) rotate(-16deg) scale(${scale.toFixed(3)})`,
          whiteSpace: 'nowrap',
          userSelect: 'none',
        }}
      >
        {active.text}
      </div>
    </AbsoluteFill>
  );
};

/**
 * 3. 副歌 2 最高潮漫画集中线 + 极轻色散（142.8s - 157.45s）
 * 在 157.45s 切入问答特写瞬间归零，制造极动到极静的骤停落差
 */
export const MangaSpeedLinesOverlay: React.FC<{
  sec: number;
  beatPulse?: number;
  inverted?: boolean;
}> = ({ sec, beatPulse = 0, inverted = false }) => {
  if (sec < 142.8 || sec >= 157.45) return null;

  const step = Math.floor(sec * 12);
  const baseOpacity = 0.14 + beatPulse * 0.2;
  const showChromatic = beatPulse > 0.35;
  const mainStroke = inverted ? PALETTE.paper : PALETTE.ink;

  const lines = Array.from({ length: 36 }, (_, i) => {
    const jitter = Math.sin(step * 17.3 + i * 9.1) * 2.4;
    const angleDeg = i * 10 + jitter;
    const rad = (angleDeg * Math.PI) / 180;
    const rIn = 560 + ((i * 53 + step * 37) % 180);
    const rOut = 1350;
    return {
      x1: 960 + Math.cos(rad) * rIn,
      y1: 540 + Math.sin(rad) * rIn,
      x2: 960 + Math.cos(rad) * rOut,
      y2: 540 + Math.sin(rad) * rOut,
      width: 1.2 + ((i + step) % 3) * 0.5,
      idx: i,
    };
  });

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg
        width="1920"
        height="1080"
        viewBox="0 0 1920 1080"
        style={{ display: 'block', width: '100%', height: '100%' }}
      >
        {showChromatic && (
          <>
            <g
              transform="translate(-2.5, 0)"
              opacity={beatPulse * 0.22}
              stroke="rgba(86,184,180,1)"
            >
              {lines.map((l) => (
                <line
                  key={`c-${l.idx}`}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  strokeWidth={l.width}
                />
              ))}
            </g>
            <g
              transform="translate(2.5, 0)"
              opacity={beatPulse * 0.18}
              stroke="rgba(220,76,94,1)"
            >
              {lines.map((l) => (
                <line
                  key={`r-${l.idx}`}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  strokeWidth={l.width}
                />
              ))}
            </g>
          </>
        )}
        <g opacity={baseOpacity} stroke={mainStroke}>
          {lines.map((l) => (
            <line
              key={`m-${l.idx}`}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              strokeWidth={l.width}
            />
          ))}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/**
 * 4. 触碰金色双环冲击波 + 晚霞暖暮胶片光晕（sec >= 178.65）
 */
export const TouchShockwaveAndBloom: React.FC<{ sec: number }> = ({ sec }) => {
  if (sec < 178.65) return null;

  const cx = 0.7119 * 1920;
  const cy = 0.3541 * 1080;

  const age = sec - 178.65;
  const ring1P = clamp01(age / 1.25);
  const ring1R = 24 + easeOutCubic(ring1P) * 1656;
  const ring1Opacity = age < 1.25 ? (1 - ring1P) * 0.72 : 0;
  const ring1Width = 5 - ring1P * 3.5;

  const ring2Age = age - 0.14;
  const ring2P = ring2Age > 0 ? clamp01(ring2Age / 1.35) : 0;
  const ring2R = 18 + easeOutCubic(ring2P) * 1302;
  const ring2Opacity =
    ring2Age > 0 && ring2Age < 1.35 ? (1 - ring2P) * 0.55 : 0;

  const bloomOpacity =
    sec >= 182.0 ? clamp01((sec - 182.0) / 2.2) * 0.19 : 0;

  return (
    <AbsoluteFill style={{ mixBlendMode: 'screen', pointerEvents: 'none' }}>
      {(ring1Opacity > 0.01 || ring2Opacity > 0.01) && (
        <svg
          width="1920"
          height="1080"
          viewBox="0 0 1920 1080"
          style={{ position: 'absolute', inset: 0 }}
        >
          {ring1Opacity > 0.01 && (
            <circle
              cx={cx}
              cy={cy}
              r={ring1R}
              fill="none"
              stroke="#FFE8AD"
              strokeWidth={ring1Width}
              opacity={ring1Opacity}
            />
          )}
          {ring2Opacity > 0.01 && (
            <circle
              cx={cx}
              cy={cy}
              r={ring2R}
              fill="none"
              stroke="#F7C4D8"
              strokeWidth={2.5}
              opacity={ring2Opacity}
            />
          )}
        </svg>
      )}
      {bloomOpacity > 0.01 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: bloomOpacity,
            background:
              'radial-gradient(ellipse 68% 60% at 71% 35%, rgba(255,222,165,0.85) 0%, rgba(244,178,220,0.45) 45%, rgba(255,200,150,0) 100%)',
          }}
        />
      )}
    </AbsoluteFill>
  );
};

/**
 * 5. 电影宽银幕黑边 -> 尾声触碰瞬间破框解放（置于字幕层之下，零遮挡字幕）
 */
export const CinematicLetterbox: React.FC<{ sec: number }> = ({ sec }) => {
  let barHeight = 52;
  if (sec >= 178.65) {
    const t = easeOutCubic((sec - 178.65) / 1.25);
    barHeight = 44 * (1 - t);
  } else if (sec >= 59.1) {
    const t = clamp01((sec - 59.1) / 1.2);
    barHeight = 52 - t * 8;
  }

  if (barHeight <= 0.3) return null;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height: barHeight,
          backgroundColor: '#121110',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: barHeight,
          backgroundColor: '#121110',
        }}
      />
    </AbsoluteFill>
  );
};
