import React from 'react';
import { AbsoluteFill } from 'remotion';
import {
  generateSlopeSpectrumBars,
  resolveSlopeStage,
  type SlopeStageWeights,
} from '../lib/stage';
import { PALETTE } from '../theme/palette';

export interface InfiniteSlopeProps {
  /** 沿斜坡推进的像素位移（60 fps 确定性计算） */
  progressPx: number;
  /** 斜坡向下倾斜角度（度），默认 16 */
  slopeAngleDeg?: number;
  /** 'bw-solid' 为黑白实体斜坡+远景视差；'lineart-only' 为纯线条剥离状态 */
  mode?: 'bw-solid' | 'lineart-only';
  /** 速度线与草稿线强度 0–1 */
  intensity?: number;
  /** 全曲秒数（传入时自动启用 5 阶段平滑递进舞台；不传则按 mode 给清爽默认） */
  sec?: number;
  /** 鼓点强拍脉冲 0–1，驱动星轨涟漪、声波频谱与电缆微颤 */
  beatPulse?: number;
}

const DASH_PERIOD = 480;
const POLE_PERIOD = 960;
const CITY_PERIOD = 1440;
const FG_PERIOD = 2200;

export const InfiniteSlope: React.FC<InfiniteSlopeProps> = ({
  progressPx,
  slopeAngleDeg = 16,
  mode = 'bw-solid',
  intensity = 0.75,
  sec,
  beatPulse = 0,
}) => {
  const isSolid = mode === 'bw-solid';
  const stageWeights: SlopeStageWeights =
    sec !== undefined
      ? resolveSlopeStage(sec)
      : {
          stage: isSolid ? 1 : 3,
          cityOpacity: isSolid ? 0.85 : 0.65,
          orbitOpacity: isSolid ? 0 : 0.55,
          spectrumOpacity: isSolid ? 0 : 0.5,
          gridOpacity: isSolid ? 0 : 0.65,
          shardsOpacity: isSolid ? 0 : 0.6,
          foregroundOpacity: isSolid ? 0 : 0.45,
          doubleOrbit: false,
        };

  const cityOffset = (progressPx * 0.1) % CITY_PERIOD;
  const farOffset = (progressPx * 0.28) % POLE_PERIOD;
  const nearOffset = progressPx % DASH_PERIOD;
  const fgOffset = (progressPx * 1.9) % FG_PERIOD;

  // 1. 高速动态线（11 条，高潮期自动拉长提亮）
  const speedBoost = intensity > 0.9 ? 1.28 : 1.0;
  const speedLines = Array.from({ length: 11 }, (_, i) => {
    const xOffset = ((i * 265 - (progressPx * 1.4) % 2600) + 2600) % 2600 - 240;
    const y = 190 + i * 68;
    const len = (170 + (i % 4) * 95) * speedBoost;
    return {
      xOffset,
      y,
      len,
      opacity: Math.min(0.42, (0.1 + (i % 3) * 0.055) * intensity * speedBoost),
    };
  });

  // 2. 旋转星轨角度与频谱柱
  const orbitDeg = (progressPx * 0.045) % 360;
  const orbitDegRev = (-progressPx * 0.032) % 360;
  const spectrumBars =
    stageWeights.spectrumOpacity > 0.01
      ? generateSlopeSpectrumBars(progressPx, beatPulse, 36)
      : [];

  // 3. 漂浮几何菱形与星芒碎片 / 纸屑（18 枚）
  const shards =
    stageWeights.shardsOpacity > 0.01
      ? Array.from({ length: 18 }, (_, i) => {
          const sx =
            ((i * 195 - (progressPx * (0.78 + (i % 4) * 0.16)) % 2600) + 2600) %
              2600 -
            220;
          const sy = 120 + ((i * 97) % 480) + Math.sin(progressPx * 0.012 + i) * 20;
          const size = 6 + (i % 4) * 3.2;
          const rot = (progressPx * (0.08 + (i % 3) * 0.04) + i * 31) % 360;
          const isTeal = i % 5 === 0;
          return { sx, sy, size, rot, isTeal, isStar: i % 3 === 0, idx: i };
        })
      : [];

  const cableSag = 345 + beatPulse * 14;

  return (
    <AbsoluteFill style={{ overflow: 'hidden', pointerEvents: 'none' }}>
      <svg
        width="1920"
        height="1080"
        viewBox="0 0 1920 1080"
        style={{ display: 'block', width: '100%', height: '100%' }}
      >
        {/* 图层 1：手书透视草稿网格与四角十字套准标 */}
        {stageWeights.gridOpacity > 0.01 && (
          <g opacity={stageWeights.gridOpacity * 0.16}>
            <g transform={`rotate(${slopeAngleDeg} 960 540)`}>
              {[180, 320, 460, 600].map((gy) => (
                <line
                  key={`gh-${gy}`}
                  x1={-400}
                  y1={gy}
                  x2={2400}
                  y2={gy}
                  stroke={PALETTE.charcoal}
                  strokeWidth={1}
                  strokeDasharray="10 14"
                />
              ))}
              {[-1, 0, 1, 2, 3, 4].map((idx) => {
                const gx = idx * 480 - (progressPx * 0.18) % 480;
                return (
                  <line
                    key={`gv-${idx}`}
                    x1={gx}
                    y1={-120}
                    x2={gx}
                    y2={900}
                    stroke={PALETTE.charcoal}
                    strokeWidth={1}
                    strokeDasharray="6 14"
                  />
                );
              })}
            </g>
            {/* 四角原画套准十字 (+) */}
            {[
              [56, 56],
              [1864, 56],
              [56, 1024],
              [1864, 1024],
            ].map(([cx, cy], idx) => (
              <g key={`reg-${idx}`} stroke={PALETTE.ink} strokeWidth={1.6} opacity={1.8}>
                <line x1={cx - 14} y1={cy} x2={cx + 14} y2={cy} />
                <line x1={cx} y1={cy - 14} x2={cx} y2={cy + 14} />
                <circle cx={cx} cy={cy} r={6} fill="none" />
              </g>
            ))}
          </g>
        )}

        {/* 图层 2：巨大旋转几何星轨刻度圆环 */}
        {stageWeights.orbitOpacity > 0.01 && (
          <g opacity={stageWeights.orbitOpacity * 0.24}>
            <g transform={`translate(1160, 430) rotate(${orbitDeg.toFixed(2)})`}>
              <circle
                cx={0}
                cy={0}
                r={310}
                fill="none"
                stroke={PALETTE.charcoal}
                strokeWidth={1.4}
                strokeDasharray="12 10"
              />
              <circle
                cx={0}
                cy={0}
                r={425}
                fill="none"
                stroke={PALETTE.charcoal}
                strokeWidth={1.1}
                strokeDasharray="4 14"
              />
              {Array.from({ length: 12 }, (_, k) => {
                const ang = (k * 30 * Math.PI) / 180;
                const x1 = Math.cos(ang) * 298;
                const y1 = Math.sin(ang) * 298;
                const x2 = Math.cos(ang) * 322;
                const y2 = Math.sin(ang) * 322;
                return (
                  <line
                    key={`tick-${k}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={PALETTE.ink}
                    strokeWidth={k % 3 === 0 ? 2 : 1.1}
                  />
                );
              })}
            </g>

            {/* 阶段 4 开启外圈反向双环 */}
            {stageWeights.doubleOrbit && (
              <g transform={`translate(1160, 430) rotate(${orbitDegRev.toFixed(2)})`}>
                <circle
                  cx={0}
                  cy={0}
                  r={540}
                  fill="none"
                  stroke={PALETTE.charcoal}
                  strokeWidth={1.3}
                  strokeDasharray="24 14 4 14"
                />
                {Array.from({ length: 8 }, (_, k) => {
                  const ang = (k * 45 * Math.PI) / 180;
                  const px = Math.cos(ang) * 540;
                  const py = Math.sin(ang) * 540;
                  return (
                    <circle
                      key={`node-${k}`}
                      cx={px}
                      cy={py}
                      r={3.5}
                      fill={k % 2 === 0 ? PALETTE.teal : PALETTE.charcoal}
                    />
                  );
                })}
              </g>
            )}

            {/* 鼓点强拍扩张细圆涟漪 */}
            {beatPulse > 0.02 && (
              <circle
                cx={1160}
                cy={430}
                r={310 + (1 - beatPulse) * 140}
                fill="none"
                stroke={PALETTE.teal}
                strokeWidth={1.6}
                opacity={beatPulse * 0.9}
              />
            )}
          </g>
        )}

        {/* 图层 3：远景城市屋顶 / 水塔天际线（0.10x 极缓视差） */}
        {stageWeights.cityOpacity > 0.01 && (
          <g
            transform={`rotate(${slopeAngleDeg} 960 540)`}
            opacity={stageWeights.cityOpacity * (isSolid ? 0.14 : 0.18)}
          >
            {[-1, 0, 1, 2].map((idx) => {
              const cx = idx * CITY_PERIOD - cityOffset;
              const d = `
                M ${cx} 560
                L ${cx} 495 L ${cx + 95} 495 L ${cx + 95} 455 L ${cx + 185} 455 L ${cx + 185} 510
                L ${cx + 270} 510 L ${cx + 270} 420 L ${cx + 350} 420 L ${cx + 350} 490
                L ${cx + 460} 490 L ${cx + 460} 440 L ${cx + 520} 415 L ${cx + 580} 440 L ${cx + 580} 520
                L ${cx + 710} 520 L ${cx + 710} 465 L ${cx + 830} 465 L ${cx + 830} 515
                L ${cx + 940} 515 L ${cx + 940} 400 L ${cx + 1040} 400 L ${cx + 1040} 485
                L ${cx + 1160} 485 L ${cx + 1160} 448 L ${cx + 1290} 448 L ${cx + 1290} 525
                L ${cx + CITY_PERIOD} 525 L ${cx + CITY_PERIOD} 560 Z
              `;
              return isSolid ? (
                <path key={`city-${idx}`} d={d} fill={PALETTE.charcoal} />
              ) : (
                <path
                  key={`city-${idx}`}
                  d={d}
                  fill="none"
                  stroke={PALETTE.charcoal}
                  strokeWidth={1.5}
                />
              );
            })}
          </g>
        )}

        {/* 背景高速动态线 */}
        <g transform={`rotate(${slopeAngleDeg} 960 540)`}>
          {speedLines.map((line, idx) => (
            <line
              key={idx}
              x1={line.xOffset}
              y1={line.y}
              x2={line.xOffset + line.len}
              y2={line.y}
              stroke={PALETTE.charcoal}
              strokeWidth={isSolid ? 2.1 : 1.4}
              strokeLinecap="round"
              opacity={line.opacity}
            />
          ))}
        </g>

        {/* 图层 4：中景电线杆、双股悬链线与漂浮几何碎片（0.28x 视差；白底模式下抬高远景地平线避开角色穿插） */}
        <g transform={`rotate(${slopeAngleDeg} 960 540)`}>
          <line
            x1={-400}
            y1={isSolid ? 560 : 450}
            x2={2400}
            y2={isSolid ? 560 : 450}
            stroke={PALETTE.charcoal}
            strokeWidth={isSolid ? 2 : 1.5}
            strokeDasharray={isSolid ? 'none' : '16 14'}
            opacity={isSolid ? 0.34 : 0.14}
          />

          {[-1, 0, 1, 2, 3].map((idx) => {
            const px = idx * POLE_PERIOD - farOffset + 320;
            return (
              <g key={idx} transform={`translate(${px}, 0)`}>
                {isSolid ? (
                  <>
                    <line
                      x1={0}
                      y1={235}
                      x2={0}
                      y2={560}
                      stroke={PALETTE.charcoal}
                      strokeWidth={6}
                      opacity={0.32}
                    />
                    <line
                      x1={-38}
                      y1={270}
                      x2={38}
                      y2={270}
                      stroke={PALETTE.charcoal}
                      strokeWidth={4}
                      opacity={0.32}
                    />
                    <line
                      x1={-26}
                      y1={300}
                      x2={26}
                      y2={300}
                      stroke={PALETTE.charcoal}
                      strokeWidth={2.5}
                      opacity={0.26}
                    />
                    <path
                      d={`M 0 272 Q ${POLE_PERIOD * 0.5} ${cableSag} ${POLE_PERIOD} 272`}
                      fill="none"
                      stroke={PALETTE.charcoal}
                      strokeWidth={1.8}
                      opacity={0.28}
                    />
                    <path
                      d={`M 0 302 Q ${POLE_PERIOD * 0.5} ${cableSag + 26} ${POLE_PERIOD} 302`}
                      fill="none"
                      stroke={PALETTE.charcoal}
                      strokeWidth={1.2}
                      opacity={0.2}
                    />
                  </>
                ) : (
                  <>
                    <line
                      x1={0}
                      y1={330}
                      x2={0}
                      y2={560}
                      stroke={PALETTE.charcoal}
                      strokeWidth={2}
                      strokeDasharray="10 10"
                      opacity={0.22}
                    />
                    <path
                      d={`M 0 345 Q ${POLE_PERIOD * 0.5} ${cableSag + 45} ${POLE_PERIOD} 345`}
                      fill="none"
                      stroke={PALETTE.charcoal}
                      strokeWidth={1.2}
                      strokeDasharray="8 10"
                      opacity={0.18}
                    />
                  </>
                )}
              </g>
            );
          })}

          {shards.map((sh) => (
            <g
              key={sh.idx}
              transform={`translate(${sh.sx.toFixed(1)}, ${sh.sy.toFixed(1)}) rotate(${sh.rot.toFixed(1)})`}
              opacity={stageWeights.shardsOpacity * (sh.isTeal ? 0.42 : 0.28)}
            >
              {sh.isStar ? (
                <path
                  d={`M 0 ${-sh.size} L ${sh.size * 0.28} ${-sh.size * 0.28} L ${sh.size} 0 L ${sh.size * 0.28} ${sh.size * 0.28} L 0 ${sh.size} L ${-sh.size * 0.28} ${sh.size * 0.28} L ${-sh.size} 0 L ${-sh.size * 0.28} ${-sh.size * 0.28} Z`}
                  fill="none"
                  stroke={sh.isTeal ? PALETTE.teal : PALETTE.charcoal}
                  strokeWidth={1.4}
                />
              ) : (
                <polygon
                  points={`0,${-sh.size} ${sh.size * 0.72},0 0,${sh.size} ${-sh.size * 0.72},0`}
                  fill="none"
                  stroke={sh.isTeal ? PALETTE.teal : PALETTE.charcoal}
                  strokeWidth={1.4}
                />
              )}
            </g>
          ))}
        </g>

        {/* 图层 5：主斜坡 + 铅笔排线肌理 + 沿坡声波频谱 + 标尺刻度 */}
        <g transform={`rotate(${slopeAngleDeg} 960 540)`}>
          {isSolid ? (
            <>
              <rect
                x={-500}
                y={660}
                width={3200}
                height={900}
                fill={PALETTE.ink}
              />
              {/* 打破黑坡死黑平块的斜向铅笔排线肌理 */}
              {Array.from({ length: 14 }, (_, hi) => {
                const hx = ((hi * 240 - nearOffset * 0.9) % 3000 + 3000) % 3000 - 300;
                return (
                  <g key={`hatch-${hi}`} opacity={0.16}>
                    <line
                      x1={hx}
                      y1={690}
                      x2={hx - 140}
                      y2={940}
                      stroke={PALETTE.paper}
                      strokeWidth={1.6}
                      strokeLinecap="round"
                    />
                    <line
                      x1={hx + 75}
                      y1={730}
                      x2={hx - 40}
                      y2={910}
                      stroke={PALETTE.paper}
                      strokeWidth={1.1}
                      strokeLinecap="round"
                      opacity={0.7}
                    />
                  </g>
                );
              })}
            </>
          ) : null}

          {/* 沿斜坡面传导的极简声波频谱短柱 */}
          {spectrumBars.length > 0 && (
            <g opacity={stageWeights.spectrumOpacity * 0.28}>
              {spectrumBars.map((val, idx) => {
                const bx = -120 + idx * 62;
                const bh = 8 + val * 44;
                return (
                  <line
                    key={`spec-${idx}`}
                    x1={bx}
                    y1={660}
                    x2={bx}
                    y2={660 - bh}
                    stroke={idx % 6 === 0 ? PALETTE.teal : PALETTE.charcoal}
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
          )}

          {/* 坡面主轮廓线 */}
          <line
            x1={-500}
            y1={660}
            x2={2700}
            y2={660}
            stroke={PALETTE.ink}
            strokeWidth={isSolid ? 5 : 4}
          />

          {/* 坡面手书刻痕与测量标尺刻度 */}
          {[-1, 0, 1, 2, 3, 4, 5].map((idx) => {
            const sx = idx * DASH_PERIOD - nearOffset;
            return (
              <g key={idx} transform={`translate(${sx}, 660)`}>
                <line
                  x1={0}
                  y1={16}
                  x2={120}
                  y2={16}
                  stroke={isSolid ? PALETTE.paper : PALETTE.charcoal}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  opacity={isSolid ? 0.35 : 0.45}
                />
                <line
                  x1={210}
                  y1={34}
                  x2={290}
                  y2={34}
                  stroke={isSolid ? PALETTE.paper : PALETTE.charcoal}
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  opacity={isSolid ? 0.22 : 0.32}
                />
                {[0, 96, 192, 288, 384].map((tx, k) => (
                  <line
                    key={`ruler-${k}`}
                    x1={tx}
                    y1={0}
                    x2={tx}
                    y2={k === 0 ? 12 : 7}
                    stroke={isSolid ? PALETTE.paper : PALETTE.charcoal}
                    strokeWidth={1.3}
                    opacity={isSolid ? 0.28 : 0.36}
                  />
                ))}
              </g>
            );
          })}
        </g>

        {/* 图层 6：超近景高速掠过电线杆/护栏剪影（1.9x 视差，黑坡段亦保持轻度掠过增加速度感） */}
        {(isSolid || stageWeights.foregroundOpacity > 0.01) && (
          <g
            transform={`rotate(${slopeAngleDeg} 960 540)`}
            opacity={
              isSolid
                ? Math.max(0.11, stageWeights.foregroundOpacity * 0.16)
                : stageWeights.foregroundOpacity * 0.14
            }
          >
            {[0, 1, 2].map((idx) => {
              const fx = idx * FG_PERIOD - fgOffset + 400;
              return (
                <g key={`fg-${idx}`}>
                  <rect
                    x={fx}
                    y={-180}
                    width={16}
                    height={1380}
                    fill={PALETTE.ink}
                  />
                  <rect
                    x={fx - 64}
                    y={120}
                    width={144}
                    height={9}
                    fill={PALETTE.ink}
                  />
                </g>
              );
            })}
          </g>
        )}
      </svg>
    </AbsoluteFill>
  );
};
