import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { TimelineData } from '../types/timeline.ts';
import {
  frameToAbsoluteSec,
  getActiveAct,
  getActiveLyric,
  getActiveLyricCue,
  getCurrentBeat,
  getEventByType,
  getEventsByType,
  integrateDeceleratedDistance,
  isInRangeSec,
  quantizeFrame,
  rangeToFrames,
  resolveClipRange,
  secToFrame,
  validateTimeline,
} from './timeline.ts';

const examplePath = resolve(process.cwd(), 'public/data/timeline.example.json');
const exampleTimeline = JSON.parse(
  readFileSync(examplePath, 'utf-8'),
) as TimelineData;

test('secToFrame 与 rangeToFrames 换算正确', () => {
  assert.equal(secToFrame(0, 60), 0);
  assert.equal(secToFrame(1.5, 60), 90);
  assert.equal(secToFrame(5.9, 60), 354);

  const range = rangeToFrames(5.9, 7.4, 60);
  assert.equal(range.startFrame, 354);
  assert.equal(range.endFrame, 444);
  assert.equal(range.durationInFrames, 90);
});

test('frameToAbsoluteSec 与 quantizeFrame 正确保留手书节奏', () => {
  assert.equal(frameToAbsoluteSec(30, 60, 10), 10.5);
  // 60 fps -> 12 fps，每 5 帧一步
  assert.equal(quantizeFrame(0, 60, 12), 0);
  assert.equal(quantizeFrame(4, 60, 12), 0);
  assert.equal(quantizeFrame(5, 60, 12), 5);
  assert.equal(quantizeFrame(9, 60, 12), 5);
  assert.equal(quantizeFrame(10, 60, 12), 10);
});

test('isInRangeSec 遵循左闭右开约定', () => {
  assert.equal(isInRangeSec(7.5, 7.5, 9.2), true);
  assert.equal(isInRangeSec(9.19, 7.5, 9.2), true);
  assert.equal(isInRangeSec(9.2, 7.5, 9.2), false);
});

test('timeline.example.json 校验通过且查询结果符合预期', () => {
  assert.deepEqual(validateTimeline(exampleTimeline), []);
  assert.equal(getEventByType(exampleTimeline, 'colorBloom')?.timeSec, 5.9);
  assert.equal(getEventsByType(exampleTimeline, 'colorBloom').length, 1);
  assert.equal(getEventsByType(exampleTimeline, 'colorStep').length, 0);
  assert.equal(getActiveAct(exampleTimeline, 0)?.id, 'outro-preview');
  assert.equal(getActiveAct(exampleTimeline, 10), undefined);
  assert.equal(getActiveLyric(exampleTimeline, 8.0)?.zh, '示例字幕（非原词）');
  assert.equal(getActiveLyric(exampleTimeline, 9.2), undefined);
  assert.equal(getCurrentBeat(exampleTimeline, 1.2)?.beat, 3);
  assert.equal(getCurrentBeat(exampleTimeline, 2.5)?.bar, 2);
});

test('getActiveLyricCue 与 resolveClipRange 行为正确', () => {
  const sample: TimelineData = {
    ...exampleTimeline,
    meta: { ...exampleTimeline.meta, durationSec: 190 },
    lyricCues: [
      { timeSec: 167.2, id: 'refrain-final', note: '末次反复' },
      { timeSec: 182, id: 'final-breath', note: '最后呼吸' },
    ],
  };

  assert.equal(getActiveLyricCue(sample, 160).current, undefined);
  assert.equal(getActiveLyricCue(sample, 160).next?.id, 'refrain-final');
  assert.equal(getActiveLyricCue(sample, 170).current?.id, 'refrain-final');
  assert.equal(getActiveLyricCue(sample, 170).next?.id, 'final-breath');

  const clip = resolveClipRange(sample, 167.2, undefined, 60);
  assert.equal(clip.clipStartSec, 167.2);
  assert.equal(clip.clipEndSec, 190);
  assert.equal(clip.startFrame, 10032);
  assert.equal(clip.durationInFrames, 1368);
});

test('validateTimeline 能检出越界、重叠与非升序错误', () => {
  const bad: TimelineData = {
    meta: { schemaVersion: 1, referenceFps: 60, durationSec: 10 },
    acts: [
      { id: 'a1', startSec: 0, endSec: 6, state: 's1' },
      { id: 'a2', startSec: 5, endSec: 11, state: 's2' },
    ],
    beats: [],
    accents: [{ timeSec: 2, type: 'ripple', strength: 1.5 }],
    lyrics: [],
    events: [
      { id: 'e2', type: 'handEnter', timeSec: 5 },
      { id: 'e1', type: 'characterStop', timeSec: 3 },
    ],
  };

  const errs = validateTimeline(bad);
  assert.ok(errs.length >= 4);
});

test('integrateDeceleratedDistance 在减速阶段严格单调递增且停下后保持恒定', () => {
  const samples = [58, 59.1, 100, 167.2, 170, 173, 176.1, 177.5];
  const values = samples.map((t) =>
    integrateDeceleratedDistance(t, 59.1, 167.2, 176.1, 620, 0),
  );
  assert.equal(values[0], 0);
  assert.equal(values[1], 0);
  for (let i = 1; i < values.length; i++) {
    assert.ok(values[i] >= values[i - 1], `index ${i} 出现倒退`);
  }
  assert.equal(values[6], values[7]);
});
