import React from 'react';
import type {
  TimelineAct,
  TimelineBeat,
  TimelineLyricCue,
} from '../types/timeline';

export interface RoughCutHudProps {
  absoluteSec: number;
  frame: number;
  clipStartSec: number;
  beat?: TimelineBeat;
  act?: TimelineAct;
  currentCue?: TimelineLyricCue;
  nextCue?: TimelineLyricCue;
  timingSummary: {
    characterStopSec: number;
    handEnterSec: number;
    colorBloomStartSec: number;
    colorBloomDurationSec: number;
    fromTimelineEvents: boolean;
  };
  activeColorStep?: {
    index: number;
    total: number;
    label: string;
    timeSec: number;
  };
  usingCustomAssets: boolean;
}

function formatClock(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

export const RoughCutHud: React.FC<RoughCutHudProps> = ({
  absoluteSec,
  frame,
  clipStartSec,
  beat,
  act,
  currentCue,
  nextCue,
  timingSummary,
  activeColorStep,
  usingCustomAssets,
}) => {
  const beatFlash = beat
    ? Math.max(0.25, 1 - (absoluteSec - beat.timeSec) * 4)
    : 0.25;

  return (
    <div
      style={{
        position: 'absolute',
        top: 28,
        left: 32,
        right: 32,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        pointerEvents: 'none',
        fontFamily:
          'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        color: '#F8F6F0',
        fontSize: 20,
        lineHeight: 1.45,
      }}
    >
      {/* 左上：时间码与节拍状态 */}
      <div
        style={{
          backgroundColor: 'rgba(20, 20, 20, 0.78)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: 10,
          padding: '14px 18px',
          minWidth: 420,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              backgroundColor: beat?.beat === 1 ? '#39C5BB' : '#E88B5A',
              opacity: beatFlash,
              display: 'inline-block',
            }}
          />
          <strong style={{ fontSize: 24 }}>
            {formatClock(absoluteSec)} ({absoluteSec.toFixed(2)}s)
          </strong>
          <span style={{ opacity: 0.75 }}>#{frame}</span>
        </div>

        <div style={{ marginTop: 6, fontSize: 17, opacity: 0.9 }}>
          {beat ? `Bar ${beat.bar} · Beat ${beat.beat}` : 'Bar - · Beat -'}
          {'  |  '}
          {act ? `Act: ${act.id} (${act.state})` : 'Act: 未划分'}
          {'  |  '}
          {`Clip >= ${clipStartSec.toFixed(1)}s`}
        </div>

        <div style={{ marginTop: 6, fontSize: 16, opacity: 0.8 }}>
          美术层：{usingCustomAssets ? '本地同源素材 (assets/)' : '占位双层 SVG'}
          {'  |  '}
          关键点来源：
          {timingSummary.fromTimelineEvents
            ? 'timeline.events'
            : '灰模默认占位（待手校）'}
        </div>

        <div style={{ marginTop: 4, fontSize: 15, color: '#BFECE8' }}>
          stop={timingSummary.characterStopSec.toFixed(2)}s · hand=
          {timingSummary.handEnterSec.toFixed(2)}s · bloom=
          {timingSummary.colorBloomStartSec.toFixed(2)}s (
          {timingSummary.colorBloomDurationSec.toFixed(2)}s)
        </div>

        {activeColorStep && (
          <div style={{ marginTop: 4, fontSize: 15, color: '#F4C16B' }}>
            {`音节染色：${activeColorStep.index}/${activeColorStep.total} · ${activeColorStep.label} (${activeColorStep.timeSec.toFixed(2)}s)`}
          </div>
        )}
      </div>

      {/* 右上：当前与下一条叙事锚点 */}
      <div
        style={{
          backgroundColor: 'rgba(20, 20, 20, 0.78)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: 10,
          padding: '14px 18px',
          maxWidth: 680,
          textAlign: 'left',
        }}
      >
        <div style={{ fontSize: 16, color: '#F3B486' }}>
          当前锚点：
          {currentCue
            ? `[${currentCue.timeSec.toFixed(2)}s] ${currentCue.id}`
            : '无'}
        </div>
        {currentCue && (
          <div style={{ marginTop: 4, fontSize: 17 }}>{currentCue.note}</div>
        )}
        {nextCue && (
          <div style={{ marginTop: 8, fontSize: 15, opacity: 0.75 }}>
            下一锚点：[{nextCue.timeSec.toFixed(2)}s] {nextCue.id} —{' '}
            {nextCue.note}
          </div>
        )}
      </div>
    </div>
  );
};
