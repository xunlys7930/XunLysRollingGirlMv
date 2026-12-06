import React from 'react';
import { PALETTE } from '../theme/palette';

export interface OutroPlaceholderArtProps {
  /** 角色在坡脚停下并缓息的进度 0–1 */
  settleProgress: number;
  /** 另一只手从右侧伸入画面的进度 0–1 */
  handEnterProgress: number;
  /** 12 fps 量化后的帧号，用于确定性手书微摆 */
  steppedFrame: number;
  /** 指尖落点 X（0–1），默认 0.5625（x=1080） */
  originX?: number;
  /** 指尖落点 Y（0–1），默认 0.48（y=518.4） */
  originY?: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

interface SharedGeometry {
  girlShiftX: number;
  girlTiltDeg: number;
  hairSway: number;
  handTranslateX: number;
  handTranslateY: number;
  handOpacity: number;
  fingertipX: number;
  fingertipY: number;
  strokeJitter: number;
}

function computeSharedGeometry({
  settleProgress,
  handEnterProgress,
  steppedFrame,
  originX = 0.5625,
  originY = 0.48,
}: OutroPlaceholderArtProps): SharedGeometry {
  const settle = easeOutCubic(settleProgress);
  const hand = easeOutCubic(handEnterProgress);

  // 12 fps 确定性轻微呼吸与手书抖动
  const breath = Math.sin(steppedFrame * 0.08) * 1.4;
  const strokeJitter = Math.sin(steppedFrame * 0.45) * 0.45;

  const fingertipX = originX * 1920;
  const fingertipY = originY * 1080;

  return {
    girlShiftX: (1 - settle) * -46,
    girlTiltDeg: (1 - settle) * -6,
    hairSway: breath,
    handTranslateX: (1 - hand) * 420,
    handTranslateY: (1 - hand) * 48,
    handOpacity: clamp01(hand * 2.2),
    fingertipX,
    fingertipY,
    strokeJitter,
  };
}

/**
 * 尾声占位全彩层（1920×1080 同源坐标系）。
 */
export const OutroPlaceholderColor: React.FC<OutroPlaceholderArtProps> = (
  props,
) => {
  const g = computeSharedGeometry(props);

  return (
    <svg
      width="1920"
      height="1080"
      viewBox="0 0 1920 1080"
      style={{ display: 'block', width: 1920, height: 1080 }}
    >
      <defs>
        <linearGradient id="outro-sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={PALETTE.skyBlue} stopOpacity="0.92" />
          <stop offset="52%" stopColor={PALETTE.softOrange} stopOpacity="0.9" />
          <stop offset="100%" stopColor={PALETTE.warmOrange} stopOpacity="0.96" />
        </linearGradient>

        <linearGradient id="outro-slope-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={PALETTE.meadowGreen} />
          <stop offset="100%" stopColor={PALETTE.meadowDeep} />
        </linearGradient>

        <radialGradient id="outro-sun-glow" cx="62%" cy="46%" r="42%">
          <stop offset="0%" stopColor="#FFF5D6" stopOpacity="0.85" />
          <stop offset="45%" stopColor={PALETTE.warmOrange} stopOpacity="0.35" />
          <stop offset="100%" stopColor={PALETTE.warmOrange} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* 晚霞与天空 */}
      <rect width="1920" height="1080" fill="url(#outro-sky-grad)" />
      <rect width="1920" height="1080" fill="url(#outro-sun-glow)" />

      {/* 远景层峦 */}
      <path
        d="M 0 650 Q 380 570 760 640 T 1420 620 T 1920 645 L 1920 1080 L 0 1080 Z"
        fill="#A9BFA8"
        opacity="0.65"
      />

      {/* 主草坡 */}
      <path
        d="M 0 605 Q 480 650 960 725 T 1920 790 L 1920 1080 L 0 1080 Z"
        fill="url(#outro-slope-grad)"
      />

      {/* 草坡受光边缘 */}
      <path
        d="M 0 605 Q 480 650 960 725 T 1920 790"
        fill="none"
        stroke="#C5DEB0"
        strokeWidth="12"
        opacity="0.55"
      />

      {/* 角色上色层（与线稿层同位置变换） */}
      <g
        transform={`translate(${g.girlShiftX}, 0) rotate(${g.girlTiltDeg} 820 730)`}
      >
        {/* 左后双马尾淡青发色 */}
        <path
          d={`M 755 510 C 665 550, 615 ${660 + g.hairSway}, 648 ${742 + g.hairSway} C 685 712, 728 632, 770 555 Z`}
          fill={PALETTE.teal}
          opacity="0.88"
        />
        {/* 右后双马尾淡青发色 */}
        <path
          d={`M 835 515 C 895 570, 922 ${675 + g.hairSway}, 892 ${748 + g.hairSway} C 856 710, 825 630, 815 555 Z`}
          fill={PALETTE.teal}
          opacity="0.82"
        />
        {/* 头部肤色 */}
        <circle cx="802" cy="528" r="56" fill="#FCE5D2" />
        {/* 头发主体 */}
        <path
          d="M 744 524 C 742 465, 858 462, 860 526 C 840 502, 772 500, 744 524 Z"
          fill={PALETTE.teal}
        />
        {/* 制服上衣 */}
        <path
          d="M 768 584 L 836 584 L 854 692 L 750 692 Z"
          fill="#EFECE6"
        />
        {/* 领带 */}
        <path d="M 800 590 L 814 635 L 800 652 L 788 635 Z" fill={PALETTE.teal} />
        {/* 百褶裙 */}
        <path
          d="M 750 690 L 854 690 L 878 748 L 728 748 Z"
          fill="#2D3748"
        />
        {/* 伸出的手（迎向来手） */}
        <path
          d={`M 840 605 Q 945 568 ${g.fingertipX - 24} ${g.fingertipY + 8}`}
          fill="none"
          stroke="#FCE5D2"
          strokeWidth="22"
          strokeLinecap="round"
        />
      </g>

      {/* 右侧伸入的手（彩层） */}
      <g
        opacity={g.handOpacity}
        transform={`translate(${g.handTranslateX}, ${g.handTranslateY})`}
      >
        <path
          d={`M ${g.fingertipX} ${g.fingertipY} C ${g.fingertipX + 75} ${g.fingertipY - 22}, ${g.fingertipX + 260} ${g.fingertipY - 40}, 1960 ${g.fingertipY - 88} L 1960 ${g.fingertipY + 34} C ${g.fingertipX + 260} ${g.fingertipY + 38}, ${g.fingertipX + 86} ${g.fingertipY + 26}, ${g.fingertipX + 8} ${g.fingertipY + 14} Z`}
          fill="#FCE5D2"
        />
        {/* 指尖暖光高光 */}
        <circle
          cx={g.fingertipX}
          cy={g.fingertipY}
          r="26"
          fill="#FFF3D1"
          opacity="0.7"
        />
      </g>
    </svg>
  );
};

/**
 * 尾声占位线稿层（1920×1080 同源坐标系，白底配合 multiply）。
 */
export const OutroPlaceholderLineart: React.FC<OutroPlaceholderArtProps> = (
  props,
) => {
  const g = computeSharedGeometry(props);
  const mainStroke = 3.6 + g.strokeJitter * 0.25;
  const thinStroke = 2.1 + g.strokeJitter * 0.2;

  return (
    <svg
      width="1920"
      height="1080"
      viewBox="0 0 1920 1080"
      style={{ display: 'block', width: 1920, height: 1080 }}
    >
      {/* 纯白底，用于 Multiply 叠在纸底与全彩层上 */}
      <rect width="1920" height="1080" fill="#FFFFFF" />

      {/* 远景草坡与地平线铅笔线 */}
      <path
        d="M 0 650 Q 380 570 760 640 T 1420 620 T 1920 645"
        fill="none"
        stroke={PALETTE.charcoal}
        strokeWidth={thinStroke}
        strokeDasharray="14 6 42 5"
        opacity="0.55"
      />
      <path
        d="M 0 605 Q 480 650 960 725 T 1920 790"
        fill="none"
        stroke={PALETTE.ink}
        strokeWidth={mainStroke}
        strokeLinecap="round"
      />

      {/* 角色线稿 */}
      <g
        transform={`translate(${g.girlShiftX}, 0) rotate(${g.girlTiltDeg} 820 730)`}
        fill="none"
        stroke={PALETTE.ink}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* 左后双马尾 */}
        <path
          d={`M 755 510 C 665 550, 615 ${660 + g.hairSway}, 648 ${742 + g.hairSway} C 685 712, 728 632, 770 555`}
          strokeWidth={mainStroke}
        />
        {/* 右后双马尾 */}
        <path
          d={`M 835 515 C 895 570, 922 ${675 + g.hairSway}, 892 ${748 + g.hairSway} C 856 710, 825 630, 815 555`}
          strokeWidth={mainStroke}
        />
        {/* 头部轮廓 */}
        <circle cx="802" cy="528" r="56" strokeWidth={mainStroke} />
        {/* 发际线 */}
        <path
          d="M 744 524 C 742 465, 858 462, 860 526 C 840 502, 772 500, 744 524"
          strokeWidth={mainStroke}
        />
        {/* 眉眼（微微低垂后抬头） */}
        <path d="M 818 524 Q 828 520 838 525" strokeWidth={thinStroke} />
        {/* 衣服与裙摆 */}
        <path
          d="M 768 584 L 750 692 L 728 748 L 878 748 L 854 692 L 836 584 Z"
          strokeWidth={mainStroke}
        />
        <path d="M 750 690 L 854 690" strokeWidth={thinStroke} />
        <path d="M 800 590 L 814 635 L 800 652 L 788 635 Z" strokeWidth={thinStroke} />
        {/* 伸出的手线稿 */}
        <path
          d={`M 840 605 Q 945 568 ${g.fingertipX - 24} ${g.fingertipY + 8}`}
          strokeWidth={mainStroke * 1.4}
        />
        {/* 脚部与草坡接触阴影线 */}
        <path d="M 776 748 L 772 802 M 828 748 L 836 806" strokeWidth={mainStroke} />
        <path
          d="M 735 812 Q 805 820 875 812"
          stroke={PALETTE.charcoal}
          strokeWidth={thinStroke}
        />
      </g>

      {/* 右侧伸入画面的手线稿 */}
      <g
        opacity={g.handOpacity}
        transform={`translate(${g.handTranslateX}, ${g.handTranslateY})`}
        fill="none"
        stroke={PALETTE.ink}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d={`M ${g.fingertipX} ${g.fingertipY} C ${g.fingertipX + 75} ${g.fingertipY - 22}, ${g.fingertipX + 260} ${g.fingertipY - 40}, 1960 ${g.fingertipY - 88}`}
          strokeWidth={mainStroke}
        />
        <path
          d={`M ${g.fingertipX + 8} ${g.fingertipY + 14} C ${g.fingertipX + 86} ${g.fingertipY + 26}, ${g.fingertipX + 260} ${g.fingertipY + 38}, 1960 ${g.fingertipY + 34}`}
          strokeWidth={mainStroke}
        />
        {/* 指节细节 */}
        <path
          d={`M ${g.fingertipX + 34} ${g.fingertipY - 4} Q ${g.fingertipX + 46} ${g.fingertipY + 4} ${g.fingertipX + 56} ${g.fingertipY + 14}`}
          stroke={PALETTE.charcoal}
          strokeWidth={thinStroke}
        />
      </g>
    </svg>
  );
};
