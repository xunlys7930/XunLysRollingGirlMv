import argparse
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter


def keep_largest_components(
    fg_bytes: bytearray,
    w: int,
    h: int,
    min_area: int = 1200,
) -> bytearray:
    """只保留面积足够大的前景连通块（少女本体与右侧伸来之手），清除天空孤立星点与碎云。"""
    visited = bytearray(w * h)
    result = bytearray(w * h)

    for sy in range(h):
        for sx in range(w):
            sidx = sy * w + sx
            if fg_bytes[sidx] == 0 or visited[sidx]:
                continue
            comp: list[int] = [sidx]
            visited[sidx] = 1
            q = deque([(sx, sy)])
            while q:
                x, y = q.popleft()
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if fg_bytes[nidx] and not visited[nidx]:
                            visited[nidx] = 1
                            comp.append(nidx)
                            q.append((nx, ny))
            if len(comp) >= min_area:
                for idx in comp:
                    result[idx] = 255
    return result


def build_subject_mask(
    color_path: Path,
    lineart_path: Path,
    out_path: Path,
    star_x_norm: float = 0.7079,
    star_y_norm: float = 0.3582,
) -> None:
    work_w, work_h = 960, 540

    with Image.open(color_path) as c_raw, Image.open(lineart_path) as l_raw:
        target_size = c_raw.size
        color_small = c_raw.convert('RGB').resize(
            (work_w, work_h),
            Image.Resampling.BILINEAR,
        )
        line_small = l_raw.convert('L').resize(
            (work_w, work_h),
            Image.Resampling.BILINEAR,
        )

    # 加粗 1px 墨线，封死腿部、手指等轮廓微小缺口，防止天空 BFS 钻入人物内部
    line_sealed = line_small.filter(ImageFilter.MinFilter(size=3))
    c_px = color_small.load()
    l_px = line_sealed.load()

    # 1. 天空与晚霞背景 BFS
    is_bg = bytearray(work_w * work_h)
    q: deque[tuple[int, int]] = deque()

    def try_seed_sky(sx: int, sy: int) -> None:
        if 0 <= sx < work_w and 0 <= sy < work_h:
            idx = sy * work_w + sx
            if not is_bg[idx] and l_px[sx, sy] >= 228:
                is_bg[idx] = 1
                q.append((sx, sy))

    for sx in range(2, work_w - 2, 8):
        try_seed_sky(sx, 2)
    for sy in range(2, int(work_h * 0.78), 6):
        try_seed_sky(work_w - 3, sy)
    for sy in range(2, int(work_h * 0.42), 6):
        try_seed_sky(2, sy)

    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < work_w and 0 <= ny < work_h:
                nidx = ny * work_w + nx
                if not is_bg[nidx] and l_px[nx, ny] >= 228:
                    is_bg[nidx] = 1
                    q.append((nx, ny))

    # 2. 剥离人物外侧的草坡背景（含受光暖黄绿草坡）
    # 少女本体位于 x < 0.60*w，且中心腿部/鞋袜在 x in [0.16*w, 0.56*w]
    for y in range(int(work_h * 0.54), work_h):
        for x in range(work_w):
            idx = y * work_w + x
            if is_bg[idx]:
                continue
            r, g, b = c_px[x, y]
            # 典型绿草 / 暖黄受光草地，且排除蓝紫色衣服与高饱和紫发
            is_green_grass = g > b + 4 and b < 205
            # 右侧远端斜坡（x > 0.59*w）和左下角边缘草坡（x < 0.08*w, y > 0.74*h）
            is_outer_slope = (x > int(work_w * 0.59) and y > int(work_h * 0.68)) or (
                x < int(work_w * 0.07) and y > int(work_h * 0.74)
            )
            if is_green_grass or is_outer_slope:
                is_bg[idx] = 1

    # 3. 保留少女本体与右侧伸来之手两大连通块，自动剔除天空孤立星点与碎云
    fg_raw = bytearray(0 if flag else 255 for flag in is_bg)
    fg_clean = keep_largest_components(fg_raw, work_w, work_h, min_area=1200)
    fg_small = Image.frombytes('L', (work_w, work_h), bytes(fg_clean))

    # 强制保留两指间的暖金色小星星区域
    draw = ImageDraw.Draw(fg_small)
    star_cx = int(round(star_x_norm * work_w))
    star_cy = int(round(star_y_norm * work_h))
    r_star = 14
    draw.ellipse(
        (star_cx - r_star, star_cy - r_star, star_cx + r_star, star_cy + r_star),
        fill=255,
    )

    # 轻度闭合发丝小空隙后放大并做轻微羽化
    closed = fg_small.filter(ImageFilter.MaxFilter(size=3))
    full_mask = closed.resize(target_size, Image.Resampling.LANCZOS).filter(
        ImageFilter.GaussianBlur(radius=1.5),
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    full_mask.save(out_path, format='PNG')
    print(f'已输出前景人物遮罩: {out_path} ({full_mask.size[0]}x{full_mask.size[1]})')


def main() -> None:
    parser = argparse.ArgumentParser(
        description='生成尾声分部位染色所需的前景人物+伸来之手遮罩。',
    )
    parser.add_argument(
        '--color',
        default='public/assets/climax_color.png',
        help='1920x1080 全彩图路径',
    )
    parser.add_argument(
        '--lineart',
        default='public/assets/climax_lineart.png',
        help='1920x1080 线稿图路径',
    )
    parser.add_argument(
        '--out',
        default='public/assets/climax_subject_mask.png',
        help='输出遮罩路径',
    )
    args = parser.parse_args()
    build_subject_mask(Path(args.color), Path(args.lineart), Path(args.out))


if __name__ == '__main__':
    main()
