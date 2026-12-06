import argparse
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter, ImageOps


def build_ratio_lut(
    black_point: float,
    white_point: float,
    gamma: float,
    min_floor: int = 12,
    ink_level: int = 24,
) -> list[int]:
    """预计算 (pixel_value, local_max) -> 线稿灰度 [ink_level, 255] 查找表。"""
    span = max(1e-6, white_point - black_point)
    out_span = 255 - ink_level
    table = [255] * (256 * 256)

    for v in range(256):
        base = v << 8
        for m in range(256):
            denom = m if m >= min_floor else min_floor
            ratio = v / denom
            if ratio >= white_point:
                table[base | m] = 255
            elif ratio <= black_point:
                table[base | m] = ink_level
            else:
                norm = (ratio - black_point) / span
                curved = norm ** gamma
                table[base | m] = int(round(ink_level + curved * out_span))
    return table


def extract_channel_lineart(
    channel: Image.Image,
    kernel_size: int,
    lut: list[int],
) -> Image.Image:
    # 先用中值滤波去掉孤立星点，再求局部最大值并轻度模糊消除方形核棱角
    despeckled = channel.filter(ImageFilter.MedianFilter(size=5))
    local_max = despeckled.filter(ImageFilter.MaxFilter(size=kernel_size)).filter(
        ImageFilter.GaussianBlur(radius=1.0)
    )
    ch_bytes = channel.tobytes()
    max_bytes = local_max.tobytes()
    mapped = bytes(lut[(v << 8) | m] for v, m in zip(ch_bytes, max_bytes))
    return Image.frombytes('L', channel.size, mapped)


def main() -> None:
    parser = argparse.ArgumentParser(
        description='从全彩定稿提取同尺寸、同源坐标系的 1920x1080 彩图与白底线稿层。',
    )
    parser.add_argument('--input', required=True, help='输入全彩原图路径')
    parser.add_argument(
        '--out-color',
        default='public/assets/climax_color.png',
        help='输出 1920x1080 全彩图路径',
    )
    parser.add_argument(
        '--out-lineart',
        default='public/assets/climax_lineart.png',
        help='输出 1920x1080 白底线稿路径',
    )
    parser.add_argument('--width', type=int, default=1920, help='目标宽度')
    parser.add_argument('--height', type=int, default=1080, help='目标高度')
    parser.add_argument(
        '--kernel',
        type=int,
        default=7,
        help='局部最大值滤波窗口大小（必须为奇数，默认 7）',
    )
    parser.add_argument(
        '--white-point',
        type=float,
        default=0.90,
        help='白场阈值（高于此比值压为纯白，默认 0.90）',
    )
    parser.add_argument(
        '--black-point',
        type=float,
        default=0.58,
        help='黑场阈值（低于此比值压为炭黑，默认 0.58）',
    )
    parser.add_argument(
        '--gamma',
        type=float,
        default=1.15,
        help='线稿中间调伽马（默认 1.15）',
    )
    args = parser.parse_args()

    if args.kernel < 3 or args.kernel % 2 == 0:
        raise ValueError('--kernel 必须是大于等于 3 的奇数')

    src_path = Path(args.input)
    if not src_path.exists():
        raise FileNotFoundError(f'找不到输入文件: {src_path}')

    out_color_path = Path(args.out_color)
    out_lineart_path = Path(args.out_lineart)
    out_color_path.parent.mkdir(parents=True, exist_ok=True)
    out_lineart_path.parent.mkdir(parents=True, exist_ok=True)

    with Image.open(src_path) as raw:
        rgb = raw.convert('RGB')

    fitted = ImageOps.fit(
        rgb,
        (args.width, args.height),
        method=Image.Resampling.LANCZOS,
    )
    fitted.save(out_color_path, format='PNG')

    # 轻度平滑微小压缩噪点，再按 R/G/B 通道分别计算局部最大值比值并取最小值
    smoothed = fitted.filter(ImageFilter.GaussianBlur(radius=0.45))
    r_ch, g_ch, b_ch = smoothed.split()
    lut = build_ratio_lut(args.black_point, args.white_point, args.gamma)

    r_line = extract_channel_lineart(r_ch, args.kernel, lut)
    g_line = extract_channel_lineart(g_ch, args.kernel, lut)
    b_line = extract_channel_lineart(b_ch, args.kernel, lut)

    lineart_l = ImageChops.darker(ImageChops.darker(r_line, g_line), b_line)
    lineart_rgb = lineart_l.convert('RGB')
    lineart_rgb.save(out_lineart_path, format='PNG')

    print(f'已输出全彩层: {out_color_path} ({fitted.size[0]}x{fitted.size[1]})')
    print(f'已输出线稿层: {out_lineart_path} ({lineart_rgb.size[0]}x{lineart_rgb.size[1]})')


if __name__ == '__main__':
    main()
