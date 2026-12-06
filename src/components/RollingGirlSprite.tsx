import React from 'react';
import { Img, staticFile } from 'remotion';
import { PALETTE } from '../theme/palette';

export interface RollingGirlSpriteProps {
  /** 合成当前帧号（60 fps） */
  frame: number;
  /** 合成帧率，默认 60 */
  fps?: number;
  /** 角色抽帧帧率，默认 12 fps 保留手书节奏 */
  rollFps?: number;
  /** 每秒翻滚圈数，默认 1.625（195 BPM 下每 2 拍一圈） */
  cyclesPerSec?: number;
  /** 起滚入场序列帧路径列表（如站立失衡、缩身准备），播完后无缝进入 spritePaths 循环 */
  introSpritePaths?: string[];
  /** 入场帧每张停留倍率（默认 2，让起滚失衡先清晰一拍再加速翻滚） */
  introHoldMultiplier?: number;
  /** 真实序列帧路径列表（如 assets/roll/frame_01.png .. frame_12.png） */
  spritePaths?: string[];
  /** 显示模式 */
  mode?: 'bw-solid' | 'lineart-only';
  /** 是否叠加手书残影 */
  showAfterimage?: boolean;
  /** 残影层数（默认 1，高潮阶段可传 2） */
  afterimageCount?: number;
  /** 是否显示调试帧号与重心十字准星 */
  showFrameIndex?: boolean;
  /** 斜坡倾角（度），与斜坡法线贴合 */
  slopeAngleDeg?: number;
  /** 外部直接传入单调递增的步进序号（用于全片减速阶段精确同步），不传则按帧号自动计算 */
  externalStep?: number;
  /** 画面尺寸（正方形），默认 520 */
  size?: number;
}

const TOTAL_POSES = 8;

interface PlaceholderPose {
  angleDeg: number;
  squashX: number;
  squashY: number;
  bobY: number;
  tailSwingDeg: number;
}

const PLACEHOLDER_POSES: PlaceholderPose[] = [
  { angleDeg: 0, squashX: 1.0, squashY: 1.0, bobY: 0, tailSwingDeg: -12 },
  { angleDeg: 45, squashX: 1.06, squashY: 0.94, bobY: 8, tailSwingDeg: 18 },
  { angleDeg: 90, squashX: 1.08, squashY: 0.92, bobY: 12, tailSwingDeg: 35 },
  { angleDeg: 135, squashX: 0.95, squashY: 1.05, bobY: 2, tailSwingDeg: 12 },
  { angleDeg: 180, squashX: 0.94, squashY: 1.06, bobY: -10, tailSwingDeg: -22 },
  { angleDeg: 225, squashX: 1.02, squashY: 0.98, bobY: -4, tailSwingDeg: -38 },
  { angleDeg: 270, squashX: 1.08, squashY: 0.92, bobY: 10, tailSwingDeg: -20 },
  { angleDeg: 315, squashX: 0.98, squashY: 1.02, bobY: 4, tailSwingDeg: 6 },
];

const PlaceholderSilhouettePose: React.FC<{
  poseIndex: number;
  mode: 'bw-solid' | 'lineart-only';
  size: number;
  opacity?: number;
}> = ({ poseIndex, mode, size, opacity = 1 }) => {
  const pose = PLACEHOLDER_POSES[poseIndex % TOTAL_POSES];
  const isSolid = mode === 'bw-solid';
  const fill = isSolid ? PALETTE.ink : 'none';
  const stroke = PALETTE.ink;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-160 -160 320 320"
      style={{ display: 'block', width: size, height: size, opacity }}
    >
      <g
        transform={`translate(0, ${pose.bobY}) rotate(${pose.angleDeg}) scale(${pose.squashX}, ${pose.squashY})`}
        stroke={stroke}
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* 蓬松大猫尾（关键动态剪影） */}
        <path
          d="M -20 42 C -95 70, -118 10, -82 -26 C -64 -42, -52 -16, -68 6 C -76 22, -48 38, -16 26"
          transform={`rotate(${pose.tailSwingDeg} -18 36)`}
          fill={isSolid ? PALETTE.charcoal : 'none'}
        />

        {/* 长卷发大剪影 */}
        <path
          d="M -38 -62 C -92 -42, -102 22, -62 56 C -42 30, -32 10, -20 -18 Z"
          fill={isSolid ? PALETTE.charcoal : 'none'}
        />

        {/* 头部轮廓 + 一对尖猫耳 */}
        <path
          d="M -34 -68 L -42 -114 L -8 -84 C 0 -86, 8 -86, 16 -84 L 46 -112 L 38 -64 C 48 -46, 46 -22, 30 -10 C 12 4, -18 4, -32 -12 C -46 -28, -46 -52, -34 -68 Z"
          fill={isSolid ? PALETTE.paper : 'none'}
        />

        {/* 双丸子发髻小轮廓 */}
        <circle cx="-38" cy="-70" r="12" fill={fill} />
        <circle cx="36" cy="-68" r="11" fill={fill} />

        {/* 蜷缩翻滚的躯干与宽振袖轮廓 */}
        <path
          d="M -22 -12 C -58 8, -68 58, -32 76 C 4 94, 52 74, 62 34 C 70 2, 40 -14, 18 -12 Z"
          fill={fill}
        />

        {/* 宽袖摆拖尾 */}
        <path
          d="M 24 6 C 68 -8, 92 22, 74 58 C 52 46, 36 32, 22 22"
          fill={isSolid ? PALETTE.charcoal : 'none'}
        />

        {/* 堆堆袜与厚底靴剪影 */}
        <path
          d="M -18 68 L -48 102 L -26 114 L 4 82 M 18 66 L 44 102 L 66 92 L 38 56"
          fill={fill}
        />
      </g>
    </svg>
  );
};

export const RollingGirlSprite: React.FC<RollingGirlSpriteProps> = ({
  frame,
  fps = 60,
  rollFps = 12,
  cyclesPerSec = 1.625,
  introSpritePaths,
  introHoldMultiplier = 2,
  spritePaths,
  mode = 'bw-solid',
  showAfterimage = true,
  afterimageCount = 1,
  showFrameIndex = false,
  slopeAngleDeg = 0,
  externalStep,
  size = 520,
}) => {
  const hasSprites = Boolean(spritePaths && spritePaths.length > 0);
  const poseCount = hasSprites ? spritePaths!.length : TOTAL_POSES;

  // 保证有效抽帧率不低于 cyclesPerSec * poseCount，按步进序号严格顺序递增，绝不跳帧
  const effectiveRollFps = Math.min(
    fps,
    Math.max(rollFps, Math.round(cyclesPerSec * poseCount)),
  );
  const stepFrames = Math.max(1, Math.round(fps / effectiveRollFps));
  const totalSteps =
    externalStep !== undefined
      ? Math.floor(externalStep)
      : Math.floor(frame / stepFrames);

  const introList = hasSprites ? (introSpritePaths ?? []) : [];
  const holdMult = Math.max(1, introHoldMultiplier);
  const introTotalSteps = introList.length * holdMult;

  const getPathAtStep = (step: number): string | undefined => {
    if (!hasSprites) return undefined;
    if (step < 0) return introList[0] ?? spritePaths![0];
    if (step < introTotalSteps) {
      return introList[Math.floor(step / holdMult)];
    }
    const loopStep = step - introTotalSteps;
    return spritePaths![loopStep % poseCount];
  };

  const inIntro = totalSteps < introTotalSteps;
  const poseIndex = inIntro
    ? Math.floor(totalSteps / holdMult)
    : (totalSteps - introTotalSteps) % poseCount;
  const prevPoseIndex = ((poseIndex - 1) % poseCount + poseCount) % poseCount;

  const currentSrc = getPathAtStep(totalSteps);
  const prevSrc = getPathAtStep(totalSteps - 1);
  const prev2Src = getPathAtStep(totalSteps - 2);
  const prev2PoseIndex = ((poseIndex - 2) % poseCount + poseCount) % poseCount;

  // 将 transform 与 mixBlendMode 放在同一元素上，避免创建隔离堆叠上下文遮挡纸底与远景
  const renderPose = (
    srcPath: string | undefined,
    fallbackIdx: number,
    opacity: number,
    offsetAlongSlopePx = 0,
  ) => {
    const transform =
      offsetAlongSlopePx !== 0
        ? `rotate(${slopeAngleDeg}deg) translate(${offsetAlongSlopePx}px, 0px)`
        : `rotate(${slopeAngleDeg}deg)`;

    if (hasSprites && srcPath) {
      return (
        <Img
          src={staticFile(srcPath)}
          style={{
            position: 'absolute',
            inset: 0,
            width: size,
            height: size,
            objectFit: 'contain',
            mixBlendMode: mode === 'lineart-only' ? 'multiply' : 'normal',
            filter: mode === 'bw-solid' ? 'contrast(1.06)' : undefined,
            opacity,
            transform,
            display: 'block',
          }}
        />
      );
    }
    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          mixBlendMode: 'multiply',
          transform,
        }}
      >
        <PlaceholderSilhouettePose
          poseIndex={fallbackIdx}
          mode={mode}
          size={size}
          opacity={opacity}
        />
      </div>
    );
  };

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        pointerEvents: 'none',
      }}
    >
      {/* 上一帧/上两帧残影拖尾（沿斜坡向坡后上方偏移） */}
      {showAfterimage &&
        afterimageCount >= 2 &&
        renderPose(prev2Src, prev2PoseIndex, 0.11, -58)}
      {showAfterimage && renderPose(prevSrc, prevPoseIndex, 0.24, -30)}

      {/* 当前姿态帧 */}
      {renderPose(currentSrc, poseIndex, 1, 0)}

      {/* 重心十字准星与帧号标识（调试用） */}
      {showFrameIndex && (
        <>
          <div
            style={{
              position: 'absolute',
              left: size / 2 - 14,
              top: size / 2,
              width: 28,
              height: 2,
              backgroundColor: PALETTE.warmOrange,
              opacity: 0.75,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: size / 2,
              top: size / 2 - 14,
              width: 2,
              height: 28,
              backgroundColor: PALETTE.warmOrange,
              opacity: 0.75,
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: 8,
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: 'rgba(20, 20, 20, 0.75)',
              color: '#F8F6F0',
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 18,
              padding: '4px 12px',
              borderRadius: 6,
            }}
          >
            {inIntro
              ? `Intro ${poseIndex + 1}/${introList.length} · ${effectiveRollFps}fps`
              : `F${poseIndex + 1}/${poseCount} · ${effectiveRollFps}fps`}
          </div>
        </>
      )}
    </div>
  );
};
