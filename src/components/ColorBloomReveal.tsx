import React, { useId } from 'react';
import { staticFile } from 'remotion';

export interface ColorStepEvent {
  timeSec: number;
  part: string;
  durationSec?: number;
  label?: string;
}

export interface ColorBloomRevealProps {
  colorLayer: React.ReactNode;
  lineartLayer: React.ReactNode;
  /** 0 到 1 的染色扩散进度（无 colorSteps 时使用） */
  progress: number;
  /** 染色模式：'radial' 为单点放射扩散；'segmented' 为人物分部位渐进染色后再全图背景变彩 */
  revealMode?: 'radial' | 'segmented';
  /** 前景人物+伸来之手灰度遮罩路径（segmented 模式需要） */
  subjectMaskSrc?: string;
  /** 按歌词音节触发的分部位染色事件列表 */
  colorSteps?: ColorStepEvent[];
  /** 当前绝对秒数（与 colorSteps 配合使用） */
  currentSec?: number;
  /** 染色起始点 X（相对画布宽度 0–1） */
  originX?: number;
  /** 染色起始点 Y（相对画布高度 0–1） */
  originY?: number;
  /** 线稿混合模式：白底线稿用 multiply，透明底也可用 normal */
  lineartBlendMode?: 'multiply' | 'normal';
  /** 线稿不透明度（验收对照时可调） */
  lineartOpacity?: number;
  /** 固定噪声种子，保证渲染确定性 */
  seed?: number;
  /** 软边模糊半径（像素） */
  maskSoftness?: number;
  /** 水彩边缘纸纹位移幅度（像素） */
  displacementScale?: number;
}

const WIDTH = 1920;
const HEIGHT = 1080;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function subProgress(p: number, start: number, end: number): number {
  if (p <= start) return 0;
  if (p >= end) return 1;
  const t = (p - start) / Math.max(1e-6, end - start);
  return 1 - Math.pow(1 - t, 2.2);
}

interface BloomSpot {
  nx: number;
  ny: number;
  maxR: number;
  start: number;
  end: number;
}

const SEGMENTED_SPOTS: BloomSpot[] = [
  { nx: 0.7119, ny: 0.3541, maxR: 130, start: 0.0, end: 0.16 },
  { nx: 0.86, ny: 0.29, maxR: 320, start: 0.04, end: 0.24 },
  { nx: 0.62, ny: 0.39, maxR: 220, start: 0.05, end: 0.24 },
  { nx: 0.49, ny: 0.49, maxR: 300, start: 0.18, end: 0.44 },
  { nx: 0.3, ny: 0.47, maxR: 260, start: 0.24, end: 0.46 },
  { nx: 0.3, ny: 0.25, maxR: 210, start: 0.38, end: 0.58 },
  { nx: 0.26, ny: 0.14, maxR: 240, start: 0.42, end: 0.62 },
  { nx: 0.15, ny: 0.33, maxR: 380, start: 0.48, end: 0.7 },
  { nx: 0.35, ny: 0.76, maxR: 420, start: 0.5, end: 0.72 },
  { nx: 0.09, ny: 0.58, maxR: 310, start: 0.52, end: 0.72 },
];

interface PartCircle {
  nx: number;
  ny: number;
  r: number;
}

const PART_SHAPES: Record<string, PartCircle[]> = {
  star: [{ nx: 0.7119, ny: 0.3541, r: 75 }],
  rightHand: [
    { nx: 0.76, ny: 0.34, r: 155 },
    { nx: 0.87, ny: 0.28, r: 195 },
    { nx: 0.96, ny: 0.22, r: 185 },
  ],
  leftHand: [
    { nx: 0.64, ny: 0.37, r: 130 },
    { nx: 0.58, ny: 0.41, r: 130 },
  ],
  sleeveOuter: [
    { nx: 0.51, ny: 0.56, r: 200 },
    { nx: 0.51, ny: 0.72, r: 175 },
  ],
  sleeveInner: [
    { nx: 0.44, ny: 0.46, r: 175 },
    { nx: 0.38, ny: 0.44, r: 160 },
  ],
  bodice: [
    { nx: 0.3, ny: 0.48, r: 165 },
    { nx: 0.29, ny: 0.59, r: 150 },
  ],
  rightSleeve: [
    { nx: 0.19, ny: 0.65, r: 200 },
    { nx: 0.13, ny: 0.85, r: 195 },
  ],
  skirt: [
    { nx: 0.27, ny: 0.72, r: 175 },
    { nx: 0.32, ny: 0.79, r: 165 },
  ],
  legsBoots: [
    { nx: 0.36, ny: 0.65, r: 195 },
    { nx: 0.44, ny: 0.86, r: 220 },
    { nx: 0.27, ny: 0.89, r: 205 },
  ],
  tail: [
    { nx: 0.08, ny: 0.59, r: 195 },
    { nx: 0.12, ny: 0.65, r: 170 },
  ],
  hair: [
    { nx: 0.13, ny: 0.35, r: 275 },
    { nx: 0.18, ny: 0.25, r: 210 },
    { nx: 0.43, ny: 0.31, r: 210 },
  ],
  faceEars: [
    { nx: 0.3, ny: 0.25, r: 175 },
    { nx: 0.26, ny: 0.14, r: 195 },
    { nx: 0.2, ny: 0.2, r: 155 },
  ],
};

function getStepProgress(
  step: ColorStepEvent,
  currentSec: number,
): number {
  if (currentSec < step.timeSec) return 0;
  const dur = step.durationSec ?? 0.18;
  if (dur <= 0) return 1;
  return easeOutCubic((currentSec - step.timeSec) / dur);
}

export const ColorBloomReveal: React.FC<ColorBloomRevealProps> = ({
  colorLayer,
  lineartLayer,
  progress,
  revealMode = 'radial',
  subjectMaskSrc,
  colorSteps,
  currentSec,
  originX = 0.5625,
  originY = 0.48,
  lineartBlendMode = 'multiply',
  lineartOpacity = 1,
  seed = 19,
  maskSoftness = 28,
  displacementScale = 72,
}) => {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const filterId = `watercolor-edge-${safeId}`;
  const worldFilterId = `watercolor-world-${safeId}`;
  const maskId = `color-bloom-mask-${safeId}`;
  const subjectMaskId = `subject-mask-${safeId}`;
  const partsMaskId = `parts-mask-${safeId}`;
  const worldMaskId = `world-mask-${safeId}`;
  const meadowClipId = `meadow-clip-${safeId}`;

  const p = clamp01(progress);
  const useSegmented = revealMode === 'segmented' && Boolean(subjectMaskSrc);
  const useSyllableSteps =
    useSegmented &&
    Boolean(colorSteps && colorSteps.length > 0) &&
    currentSec !== undefined;

  // 放射模式参数
  const cx = originX * WIDTH;
  const cy = originY * HEIGHT;
  const maxCornerDist = Math.max(
    Math.hypot(cx, cy),
    Math.hypot(WIDTH - cx, cy),
    Math.hypot(cx, HEIGHT - cy),
    Math.hypot(WIDTH - cx, HEIGHT - cy),
  );
  const maxRadius = maxCornerDist + maskSoftness * 2 + displacementScale + 40;
  const easedProgress =
    p < 0.25
      ? (p / 0.25) * 0.085
      : 0.085 + Math.pow((p - 0.25) / 0.75, 1.45) * 0.915;
  const baseRadius = p <= 0 ? 0 : Math.max(6, easedProgress * maxRadius);
  const tailFade = p > 0.88 ? 1 - (p - 0.88) / 0.12 : 1;
  const activeSoftness = Math.max(0, maskSoftness * tailFade);
  const activeDisplacement = Math.max(0, displacementScale * tailFade);
  const lobeOffset = baseRadius * 0.16;

  // 音节阶跃模式 vs 连续分段模式的进度计算
  const subjectSteps = useSyllableSteps
    ? colorSteps!.filter((s) => s.part !== 'meadow' && s.part !== 'sky')
    : [];
  const meadowStep = useSyllableSteps
    ? colorSteps!.find((s) => s.part === 'meadow')
    : undefined;
  const skyStep = useSyllableSteps
    ? colorSteps!.find((s) => s.part === 'sky')
    : undefined;

  const subjectStepProgresses = subjectSteps.map((s) => ({
    step: s,
    p: getStepProgress(s, currentSec!),
  }));
  const anySubjectActive = useSyllableSteps
    ? subjectStepProgresses.some((item) => item.p > 0)
    : p > 0;
  const allSubjectDone = useSyllableSteps
    ? subjectStepProgresses.length > 0 &&
      subjectStepProgresses.every((item) => item.p >= 0.995)
    : p >= 0.74;

  const meadowP = useSyllableSteps
    ? meadowStep
      ? getStepProgress(meadowStep, currentSec!)
      : 0
    : 0;
  const skyP = useSyllableSteps
    ? skyStep
      ? getStepProgress(skyStep, currentSec!)
      : 0
    : subProgress(p, 0.76, 1.0);

  const worldActive = meadowP > 0 || skyP > 0;
  const worldTailFade = skyP > 0.72 ? 1 - (skyP - 0.72) / 0.28 : 1;
  const worldSoftness = Math.max(0, maskSoftness * 1.1 * worldTailFade);
  const worldDisplacement = Math.max(
    0,
    displacementScale * 1.15 * worldTailFade,
  );
  const worldCx = 0.42 * WIDTH;
  const worldCy = 0.56 * HEIGHT;
  const worldMaxRadius =
    Math.hypot(WIDTH - worldCx, worldCy) +
    maskSoftness * 2 +
    displacementScale +
    120;
  const skyRadius = skyP <= 0 ? 0 : Math.max(24, skyP * worldMaxRadius);

  return (
    <div
      style={{
        position: 'relative',
        width: WIDTH,
        height: HEIGHT,
        overflow: 'hidden',
      }}
    >
      {useSegmented ? (
        <svg
          width={WIDTH}
          height={HEIGHT}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          style={{
            position: 'absolute',
            inset: 0,
            width: WIDTH,
            height: HEIGHT,
            display: 'block',
          }}
        >
          <defs>
            <filter
              id={filterId}
              x="-20%"
              y="-20%"
              width="140%"
              height="140%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.015"
                numOctaves={3}
                seed={seed}
                result="paperNoise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="paperNoise"
                scale={displacementScale * 0.72}
                xChannelSelector="R"
                yChannelSelector="G"
                result="displaced"
              />
              <feGaussianBlur
                in="displaced"
                stdDeviation={maskSoftness * 0.7}
                result="softEdge"
              />
            </filter>

            <filter
              id={worldFilterId}
              x="-20%"
              y="-20%"
              width="140%"
              height="140%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.011"
                numOctaves={3}
                seed={seed + 7}
                result="worldNoise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="worldNoise"
                scale={worldDisplacement}
                xChannelSelector="R"
                yChannelSelector="G"
                result="displaced"
              />
              <feGaussianBlur
                in="displaced"
                stdDeviation={worldSoftness}
                result="softEdge"
              />
            </filter>

            <clipPath id={meadowClipId}>
              <path d="M -80 570 L 1960 1040 L 1960 1160 L -80 1160 Z" />
            </clipPath>

            {/* 遮罩 1：锁死少女全身与伸来之手的外轮廓 */}
            <mask
              id={subjectMaskId}
              maskUnits="userSpaceOnUse"
              x={0}
              y={0}
              width={WIDTH}
              height={HEIGHT}
              style={{ maskType: 'luminance' }}
            >
              <rect width={WIDTH} height={HEIGHT} fill="#000000" />
              <image
                href={staticFile(subjectMaskSrc!)}
                x={0}
                y={0}
                width={WIDTH}
                height={HEIGHT}
                preserveAspectRatio="none"
              />
            </mask>

            {/* 遮罩 2：人物分部位依次晕开（支持音节阶跃或连续进度） */}
            <mask
              id={partsMaskId}
              maskUnits="userSpaceOnUse"
              x={0}
              y={0}
              width={WIDTH}
              height={HEIGHT}
            >
              <rect width={WIDTH} height={HEIGHT} fill="#000000" />
              {allSubjectDone ? (
                <rect width={WIDTH} height={HEIGHT} fill="#FFFFFF" />
              ) : useSyllableSteps ? (
                anySubjectActive && (
                  <g filter={`url(#${filterId})`} fill="#FFFFFF">
                    {subjectStepProgresses.map(({ step, p: sp }) => {
                      if (sp <= 0) return null;
                      const circles =
                        PART_SHAPES[step.part] ?? [
                          { nx: originX, ny: originY, r: 160 },
                        ];
                      return (
                        <g key={step.part}>
                          {circles.map((c, idx) => {
                            const cxPos =
                              (step.part === 'star' ? originX : c.nx) * WIDTH;
                            const cyPos =
                              (step.part === 'star' ? originY : c.ny) * HEIGHT;
                            const r = Math.max(8, sp * c.r);
                            return (
                              <circle
                                key={idx}
                                cx={cxPos}
                                cy={cyPos}
                                r={r}
                              />
                            );
                          })}
                        </g>
                      );
                    })}
                  </g>
                )
              ) : p > 0 ? (
                <g filter={`url(#${filterId})`} fill="#FFFFFF">
                  {SEGMENTED_SPOTS.map((spot, idx) => {
                    const sp = subProgress(p, spot.start, spot.end);
                    if (sp <= 0) return null;
                    const r = Math.max(8, sp * spot.maxR);
                    const scx = (idx === 0 ? originX : spot.nx) * WIDTH;
                    const scy = (idx === 0 ? originY : spot.ny) * HEIGHT;
                    return (
                      <g key={idx}>
                        <circle cx={scx} cy={scy} r={r} />
                        <ellipse
                          cx={scx - r * 0.15}
                          cy={scy + r * 0.12}
                          rx={r * 0.92}
                          ry={r * 0.8}
                        />
                      </g>
                    );
                  })}
                </g>
              ) : null}
            </mask>

            {/* 遮罩 3：草坡先行亮起，随后暮色天空水彩染满全图 */}
            <mask
              id={worldMaskId}
              maskUnits="userSpaceOnUse"
              x={0}
              y={0}
              width={WIDTH}
              height={HEIGHT}
            >
              <rect width={WIDTH} height={HEIGHT} fill="#000000" />
              {skyP >= 0.995 ? (
                <rect width={WIDTH} height={HEIGHT} fill="#FFFFFF" />
              ) : (
                <>
                  {meadowP > 0 && (
                    <g
                      clipPath={`url(#${meadowClipId})`}
                      filter={`url(#${filterId})`}
                      fill="#FFFFFF"
                    >
                      <ellipse
                        cx={0.38 * WIDTH}
                        cy={0.86 * HEIGHT}
                        rx={Math.max(40, meadowP * 1750)}
                        ry={Math.max(30, meadowP * 520)}
                      />
                    </g>
                  )}
                  {skyP > 0 && (
                    <g filter={`url(#${worldFilterId})`} fill="#FFFFFF">
                      <circle cx={worldCx} cy={worldCy} r={skyRadius} />
                      <ellipse
                        cx={worldCx + skyRadius * 0.18}
                        cy={worldCy - skyRadius * 0.12}
                        rx={skyRadius * 0.96}
                        ry={skyRadius * 0.82}
                      />
                    </g>
                  )}
                </>
              )}
            </mask>
          </defs>

          {/* 层 1（底层）：背景全图彩层（草坡与暮色天空） */}
          {worldActive && (
            <foreignObject
              x={0}
              y={0}
              width={WIDTH}
              height={HEIGHT}
              mask={`url(#${worldMaskId})`}
            >
              <div style={{ width: WIDTH, height: HEIGHT, position: 'relative' }}>
                {colorLayer}
              </div>
            </foreignObject>
          )}

          {/* 层 2（中层）：被 subjectMask 裁切的人物分部位彩层 */}
          {anySubjectActive && (
            <g mask={`url(#${subjectMaskId})`}>
              <g mask={`url(#${partsMaskId})`}>
                <foreignObject x={0} y={0} width={WIDTH} height={HEIGHT}>
                  <div
                    style={{ width: WIDTH, height: HEIGHT, position: 'relative' }}
                  >
                    {colorLayer}
                  </div>
                </foreignObject>
              </g>
            </g>
          )}
        </svg>
      ) : (
        /* 原有单点放射扩散模式 */
        <svg
          width={WIDTH}
          height={HEIGHT}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          style={{
            position: 'absolute',
            inset: 0,
            width: WIDTH,
            height: HEIGHT,
            display: 'block',
          }}
        >
          <defs>
            <filter
              id={filterId}
              x="-20%"
              y="-20%"
              width="140%"
              height="140%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.014"
                numOctaves={3}
                seed={seed}
                result="paperNoise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="paperNoise"
                scale={activeDisplacement}
                xChannelSelector="R"
                yChannelSelector="G"
                result="displaced"
              />
              <feGaussianBlur
                in="displaced"
                stdDeviation={activeSoftness}
                result="softEdge"
              />
            </filter>

            <mask
              id={maskId}
              maskUnits="userSpaceOnUse"
              x={0}
              y={0}
              width={WIDTH}
              height={HEIGHT}
            >
              <rect width={WIDTH} height={HEIGHT} fill="#000000" />
              {p >= 0.98 ? (
                <rect width={WIDTH} height={HEIGHT} fill="#FFFFFF" />
              ) : p > 0 ? (
                <g filter={`url(#${filterId})`} fill="#FFFFFF">
                  <circle cx={cx} cy={cy} r={baseRadius} />
                  <ellipse
                    cx={cx - lobeOffset * 0.95}
                    cy={cy - lobeOffset * 0.38}
                    rx={baseRadius * 0.98}
                    ry={baseRadius * 0.84}
                    transform={`rotate(-14 ${cx} ${cy})`}
                  />
                  <ellipse
                    cx={cx + lobeOffset * 0.88}
                    cy={cy + lobeOffset * 0.35}
                    rx={baseRadius * 0.94}
                    ry={baseRadius * 0.8}
                    transform={`rotate(18 ${cx} ${cy})`}
                  />
                  <ellipse
                    cx={cx + lobeOffset * 0.22}
                    cy={cy - lobeOffset * 0.85}
                    rx={baseRadius * 0.85}
                    ry={baseRadius * 0.96}
                    transform={`rotate(6 ${cx} ${cy})`}
                  />
                  <ellipse
                    cx={cx - lobeOffset * 0.45}
                    cy={cy + lobeOffset * 0.72}
                    rx={baseRadius * 0.92}
                    ry={baseRadius * 0.78}
                    transform={`rotate(-26 ${cx} ${cy})`}
                  />
                </g>
              ) : null}
            </mask>
          </defs>

          <foreignObject
            x={0}
            y={0}
            width={WIDTH}
            height={HEIGHT}
            mask={`url(#${maskId})`}
          >
            <div
              style={{
                width: WIDTH,
                height: HEIGHT,
                position: 'relative',
              }}
            >
              {colorLayer}
            </div>
          </foreignObject>
        </svg>
      )}

      {/* 上层：同源坐标系的线稿层，保证不被染色吃掉 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          width: WIDTH,
          height: HEIGHT,
          mixBlendMode: lineartBlendMode,
          opacity: lineartOpacity,
          pointerEvents: 'none',
        }}
      >
        {lineartLayer}
      </div>
    </div>
  );
};
