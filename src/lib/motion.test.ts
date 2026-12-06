import test from 'node:test';
import assert from 'node:assert/strict';
import type { TimelineLyric } from '../types/timeline.ts';
import { integrateWindTravel, pickWindFrameIndex } from './wind.ts';
import {
  computeCharBounceTransforms,
  normalizeLyricLayout,
  resolveLyricRenderItems,
} from './lyrics.ts';
import {
  generateSlopeSpectrumBars,
  resolveSlopeStage,
} from './stage.ts';

test('pickWindFrameIndex 在静风期停留在首帧并遵守 restingFloorIndex', () => {
  assert.equal(
    pickWindFrameIndex({
      sec: 0.4,
      frameCount: 3,
      calmIntroSec: 0.85,
      restingFloorIndex: 1,
    }),
    0,
  );

  for (let i = 9; i < 120; i++) {
    const sec = i * 0.1;
    const idx = pickWindFrameIndex({
      sec,
      frameCount: 3,
      calmIntroSec: 0.85,
      restingFloorIndex: 1,
      gustTimesSec: [2.5],
    });
    assert.ok(idx >= 1 && idx <= 2, `期望 idx 在 [1,2]，实际为 ${idx} @ ${sec}s`);
  }
});

test('pickWindFrameIndex 在阵风触点触发完整掠过且确定性一致', () => {
  const seen = new Set<number>();
  for (let ms = 0; ms <= 1400; ms += 40) {
    const sec = 4.0 + ms / 1000;
    const idx = pickWindFrameIndex({
      sec,
      frameCount: 4,
      cycleFps: 5,
      gustTimesSec: [4.0],
      restingFloorIndex: 0,
    });
    assert.ok(idx >= 0 && idx <= 3);
    seen.add(idx);
  }
  assert.ok(seen.has(0) && seen.has(3), '阵风应完整掠过底帧与顶帧');
  assert.equal(
    pickWindFrameIndex({ sec: 4.18, frameCount: 4, gustTimesSec: [4.0] }),
    pickWindFrameIndex({ sec: 4.18, frameCount: 4, gustTimesSec: [4.0] }),
  );
});

const SAMPLE_LYRICS: TimelineLyric[] = [
  { startSec: 1.0, endSec: 2.5, jp: '示例第一句', zh: '第一句译文' },
  { startSec: 3.1, endSec: 4.2, jp: '示例第二句', zh: '第二句译文', layout: 'bottom' },
  { startSec: 4.35, endSec: 5.5, jp: '示例第三句', zh: '第三句译文' },
];

test('resolveLyricRenderItems 在阅读期间保持水平静止，读完沿16度斜坡滚走且零叠字', () => {
  // 阅读期间严格水平静止
  const reading = resolveLyricRenderItems(SAMPLE_LYRICS, 1.8, 'top-right', 'roll-slope', 16);
  assert.equal(reading.length, 1);
  assert.equal(reading[0].phase, 'reading');
  assert.equal(reading[0].translateX, 0);
  assert.equal(reading[0].translateY, 0);
  assert.equal(reading[0].rotateDeg, 0);
  assert.equal(reading[0].layout, 'top-right');

  // 第一句读完后在 0.6s 空隙内沿斜坡向右下滚走
  const exiting = resolveLyricRenderItems(SAMPLE_LYRICS, 2.75, 'top-right', 'roll-slope', 16);
  assert.equal(exiting.length, 1);
  assert.equal(exiting[0].phase, 'exiting');
  assert.ok(exiting[0].translateX > 0, '沿斜坡滚走 X 应向右增加');
  assert.ok(exiting[0].rotateDeg > 0, '沿斜坡滚走应有正向旋转');

  // 下一句开始后旧句必须彻底消失，不叠字
  const nextStarted = resolveLyricRenderItems(SAMPLE_LYRICS, 3.15, 'top-right', 'roll-slope', 16);
  assert.equal(nextStarted.length, 1);
  assert.equal(nextStarted[0].lyric.zh, '第二句译文');
  assert.equal(nextStarted[0].layout, 'bottom-center');
});

test('resolveLyricRenderItems 密集唱段自动降级淡出，尾声停滚仅原地淡出', () => {
  // 第二句到第三句间隔 0.15s (< 0.22s)，应降级为原地淡出（无位移旋转）
  const denseExit = resolveLyricRenderItems(SAMPLE_LYRICS, 4.26, 'top-right', 'roll-slope', 16);
  assert.equal(denseExit.length, 1);
  assert.equal(denseExit[0].phase, 'exiting');
  assert.equal(denseExit[0].translateX, 0);
  assert.equal(denseExit[0].translateY, 0);
  assert.equal(denseExit[0].rotateDeg, 0);
  assert.ok(denseExit[0].opacity > 0 && denseExit[0].opacity < 1);

  // fade-stop 模式下即使空隙很大也不滚走
  const outroExit = resolveLyricRenderItems(SAMPLE_LYRICS, 5.75, 'bottom-center', 'fade-stop', 16);
  assert.equal(outroExit.length, 1);
  assert.equal(outroExit[0].translateX, 0);
  assert.equal(outroExit[0].rotateDeg, 0);
  assert.ok(outroExit[0].opacity > 0 && outroExit[0].opacity < 1);

  assert.equal(normalizeLyricLayout('bottom', 'right-center'), 'bottom-center');
  assert.equal(normalizeLyricLayout('unknown-layout', 'right-center'), 'right-center');
});

test('integrateWindTravel 跨阶段提速连续单调递增且无跳变', () => {
  const segs = [
    { startSec: 0, speed: 0.55 },
    { startSec: 6.0, speed: 1.05 },
    { startSec: 9.85, speed: 2.35 },
  ];
  const at6 = integrateWindTravel(6.0, segs);
  const at985 = integrateWindTravel(9.85, segs);
  const at12 = integrateWindTravel(12.0, segs);

  assert.ok(Math.abs(at6 - 6.0 * 0.55) < 1e-9);
  assert.ok(at985 > at6);
  assert.ok(at12 > at985);
  // 在 9.85s 边界前后 1ms 连续无跳变
  const before = integrateWindTravel(9.849, segs);
  const after = integrateWindTravel(9.851, segs);
  assert.ok(after - before < 0.01);
});

test('resolveLyricRenderItems 同一句跨镜锁定入场位置，绝不在阅读或退场时跳位', () => {
  const crossCut: TimelineLyric[] = [
    { startSec: 89.73, endSec: 93.61, jp: 'まだですよ', zh: '还不行哦' },
  ];
  const resolver = (s: number) => (s < 92.0 ? 'top-left' : 'top-right');
  const beforeCut = resolveLyricRenderItems(crossCut, 91.5, resolver, 'breeze', 16);
  const afterCut = resolveLyricRenderItems(crossCut, 92.5, resolver, 'breeze', 16);
  const exiting = resolveLyricRenderItems(crossCut, 93.75, resolver, 'breeze', 16);
  assert.equal(beforeCut[0].layout, 'top-left');
  assert.equal(afterCut[0].layout, 'top-left');
  assert.equal(exiting[0].layout, 'top-left');
});

test('computeCharBounceTransforms 缺打点时全静止不均分，仅显式听校打点才轻跳', () => {
  const text = '你好，世界！';
  // 未提供 charTimesSec 时全部静止
  const staticRes = computeCharBounceTransforms(text, 10.0, 12.0, 10.52);
  assert.equal(staticRes.length, 6);
  assert.ok(staticRes.every((c) => !c.active && c.translateY === 0 && c.scale === 1));

  // 仅当显式传入听校后的逐字时刻时才在对应字激活轻跳
  const custom = computeCharBounceTransforms('风起', 10.0, 12.0, 11.55, {
    charTimesSec: [10.2, 11.5],
  });
  assert.equal(custom[0].active, false);
  assert.equal(custom[1].active, true);
  assert.ok(custom[1].translateY < 0);

  // 软跳模式幅度减半
  const softCustom = computeCharBounceTransforms('风起', 10.0, 12.0, 11.55, {
    charTimesSec: [10.2, 11.5],
    soft: true,
  });
  assert.ok(Math.abs(softCustom[1].translateY) < Math.abs(custom[1].translateY));
});

test('resolveSlopeStage 五阶段平滑递进且各层权重随音乐情绪递增后收敛', () => {
  const s1 = resolveSlopeStage(65);
  assert.equal(s1.stage, 1);
  assert.equal(s1.orbitOpacity, 0);
  assert.equal(s1.spectrumOpacity, 0);
  assert.equal(s1.doubleOrbit, false);

  const s2 = resolveSlopeStage(83);
  assert.equal(s2.stage, 2);
  assert.ok(s2.orbitOpacity > 0);
  assert.ok(s2.spectrumOpacity > 0);
  assert.equal(s2.gridOpacity, 0);

  const s3 = resolveSlopeStage(120);
  assert.equal(s3.stage, 3);
  assert.ok(s3.gridOpacity > 0);
  assert.ok(s3.shardsOpacity > 0);
  assert.equal(s3.doubleOrbit, false);

  const s4 = resolveSlopeStage(152);
  assert.equal(s4.stage, 4);
  assert.equal(s4.doubleOrbit, true);
  assert.ok(s4.orbitOpacity > s2.orbitOpacity);

  const s5 = resolveSlopeStage(175);
  assert.equal(s5.stage, 5);
  assert.ok(s5.orbitOpacity < 0.05);
});

test('generateSlopeSpectrumBars 输出合法范围且强拍能量明显抬升', () => {
  const calm = generateSlopeSpectrumBars(1200, 0, 36);
  const pulse = generateSlopeSpectrumBars(1200, 1, 36);
  assert.equal(calm.length, 36);
  assert.equal(pulse.length, 36);
  for (let i = 0; i < 36; i++) {
    assert.ok(calm[i] >= 0.08 && calm[i] <= 1.0);
    assert.ok(pulse[i] >= calm[i]);
  }
  const sumCalm = calm.reduce((a, b) => a + b, 0);
  const sumPulse = pulse.reduce((a, b) => a + b, 0);
  assert.ok(sumPulse > sumCalm);
});
