import argparse
from collections import deque
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps


def clean_white_background(gray: Image.Image, white_cutoff: int) -> Image.Image:
    """将浅灰纸底压成纯白 255，保留柔和炭黑铅笔线条。"""
    black_floor = 24
    span = max(1, white_cutoff - black_floor)
    lut = [
        255
        if v >= white_cutoff
        else (0 if v <= 0 else int(round(max(0, v - black_floor) / span * 255)))
        for v in range(256)
    ]
    return gray.point(lut)


def strip_ground_grass(gray: Image.Image) -> Image.Image:
    """通过外部白背景洪水填充保护闭合人物本体，精准擦除底部开放草坪斜线与孤立草丛。"""
    w, h = gray.size
    px = gray.load()
    is_outside = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()

    def try_seed(sx: int, sy: int) -> None:
        idx = sy * w + sx
        if not is_outside[idx] and px[sx, sy] >= 228:
            is_outside[idx] = 1
            q.append((sx, sy))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not is_outside[nidx] and px[nx, ny] >= 228:
                    is_outside[nidx] = 1
                    q.append((nx, ny))

    # 过滤掉极小的闭合草环（面积 < 40），只保留真正的人物内部闭合区域
    inside = bytearray(0 if flag else 255 for flag in is_outside)
    visited = bytearray(w * h)
    filtered_inside = bytearray(w * h)
    for sy in range(h):
        for sx in range(w):
            sidx = sy * w + sx
            if not inside[sidx] or visited[sidx]:
                continue
            comp: list[int] = [sidx]
            visited[sidx] = 1
            cq = deque([(sx, sy)])
            while cq:
                x, y = cq.popleft()
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if inside[nidx] and not visited[nidx]:
                            visited[nidx] = 1
                            comp.append(nidx)
                            cq.append((nx, ny))
            if len(comp) >= 40:
                for idx in comp:
                    filtered_inside[idx] = 255

    # 向外扩 2px 罩住人物本体的外轮廓线与手指尖，同时不保护紧贴鞋底/手掌下方的外侧草线
    protected = Image.frombytes('L', (w, h), bytes(filtered_inside)).filter(
        ImageFilter.MaxFilter(size=5),
    )
    prot_px = protected.load()

    out = gray.copy()
    out_px = out.load()
    y_bottom_band = int(h * 0.72)
    y_left_band = int(h * 0.64)
    x_left_limit = int(w * 0.35)

    for y in range(y_left_band, h):
        for x in range(w):
            in_ground_zone = y >= y_bottom_band or x < x_left_limit
            if in_ground_zone and prot_px[x, y] == 0:
                out_px[x, y] = 255

    # 二次清理：删除与主人物分离、且整个包围盒都在底部草坪带的残余草屑
    c_vis = bytearray(w * h)
    comps: list[tuple[int, int, list[int]]] = []
    for sy in range(h):
        for sx in range(w):
            sidx = sy * w + sx
            if out_px[sx, sy] >= 245 or c_vis[sidx]:
                continue
            c_vis[sidx] = 1
            comp = [sidx]
            min_y = sy
            cq = deque([(sx, sy)])
            while cq:
                x, y = cq.popleft()
                if y < min_y:
                    min_y = y
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if out_px[nx, ny] < 245 and not c_vis[nidx]:
                            c_vis[nidx] = 1
                            comp.append(nidx)
                            cq.append((nx, ny))
            comps.append((len(comp), min_y, comp))

    if comps:
        comps.sort(key=lambda item: item[0], reverse=True)
        for area, min_y, comp in comps[1:]:
            if min_y >= y_bottom_band and area < 1800:
                for idx in comp:
                    out_px[idx % w, idx // w] = 255

    return out


def compute_dark_bbox(
    gray: Image.Image,
    threshold: int = 245,
) -> tuple[int, int, int, int] | None:
    """计算非白前景像素的包围盒。"""
    inverted = ImageOps.invert(gray)
    min_signal = 255 - threshold
    mask = inverted.point(lambda v: 255 if v > min_signal else 0)
    return mask.getbbox()


def make_exterior_transparent(gray: Image.Image) -> Image.Image:
    """将画布外部白背景转为透明，保留人物闭合轮廓内部为实心暖纸色 (#F2EFE9)，防止透穿背景。"""
    w, h = gray.size
    px = gray.load()
    is_outside = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()

    def try_seed(sx: int, sy: int) -> None:
        idx = sy * w + sx
        if not is_outside[idx] and px[sx, sy] >= 235:
            is_outside[idx] = 1
            q.append((sx, sy))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not is_outside[nidx] and px[nx, ny] >= 235:
                    is_outside[nidx] = 1
                    q.append((nx, ny))

    # 人物内部像素 alpha=255，外部 alpha=0；外围边缘浅灰线条保留平滑半透明过渡
    alpha_bytes = bytearray(w * h)
    for i in range(w * h):
        if is_outside[i]:
            v = px[i % w, i // w]
            alpha_bytes[i] = 0 if v >= 242 else int((242 - v) * 255 / 40)
        else:
            alpha_bytes[i] = 255

    alpha_img = Image.frombytes('L', (w, h), bytes(alpha_bytes))
    # 轻微平滑外部边缘 1px，避免锯齿
    alpha_blur = alpha_img.filter(ImageFilter.GaussianBlur(radius=0.6))
    a_px = alpha_img.load()
    ab_px = alpha_blur.load()
    for y in range(h):
        for x in range(w):
            if is_outside[y * w + x]:
                a_px[x, y] = min(255, ab_px[x, y])

    # 将灰度映射到暖纸色底 (#F2EFE9 -> 242, 239, 233)
    r_ch = gray.point(lambda v: int(round(v * 242 / 255)))
    g_ch = gray.point(lambda v: int(round(v * 239 / 255)))
    b_ch = gray.point(lambda v: int(round(v * 233 / 255)))
    return Image.merge('RGBA', (r_ch, g_ch, b_ch, alpha_img))


def find_clean_split_x(
    sheet: Image.Image,
    approx_x: float,
    y0: int,
    y1: int,
    search_half_width: int,
) -> int:
    """在均分边界附近寻找最纯净的白色垂直切分线，防止邻格发丝/猫尾串格。"""
    w, _ = sheet.size
    px = sheet.load()
    lo = max(1, int(round(approx_x)) - search_half_width)
    hi = min(w - 2, int(round(approx_x)) + search_half_width)

    best_x = int(round(approx_x))
    best_score = (-1, -1.0)
    for x in range(lo, hi + 1):
        col_vals = [px[x, y] for y in range(y0, y1)]
        min_v = min(col_vals)
        avg_v = sum(col_vals) / max(1, len(col_vals))
        dist_penalty = abs(x - approx_x) * 0.01
        score = (min_v, avg_v - dist_penalty)
        if score > best_score:
            best_score = score
            best_x = x
    return best_x


def main() -> None:
    parser = argparse.ArgumentParser(
        description='将 4x2 或 4x3 翻滚姿势图集切分为对齐的正方形序列帧。',
    )
    parser.add_argument('--input', required=True, help='输入的翻滚姿势图路径')
    parser.add_argument(
        '--out-dir',
        default='public/assets/roll',
        help='输出序列帧目录（默认 public/assets/roll）',
    )
    parser.add_argument('--cols', type=int, default=4, help='网格列数（默认 4）')
    parser.add_argument('--rows', type=int, default=2, help='网格行数（默认 2）')
    parser.add_argument(
        '--size',
        type=int,
        default=768,
        help='输出正方形画布边长（默认 768）',
    )
    parser.add_argument(
        '--inset',
        type=float,
        default=0.0,
        help='每格四边内缩比例以剔除网格边框线（默认 0.0）',
    )
    parser.add_argument(
        '--white-cutoff',
        type=int,
        default=232,
        help='白色阈值，大于等于该灰度压成纯白（默认 232）',
    )
    parser.add_argument(
        '--flip-x',
        action='store_true',
        help='水平镜像每格，使其朝右顺时针翻滚',
    )
    parser.add_argument(
        '--align',
        choices=['preserve-y', 'center', 'bottom'],
        default='preserve-y',
        help='垂直对齐方式：preserve-y、center、bottom',
    )
    parser.add_argument(
        '--auto-gutter',
        action='store_true',
        help='在均分边界 ±8% 窗口内自动寻找纯白垂直沟槽切分',
    )
    parser.add_argument(
        '--strip-ground',
        action='store_true',
        help='自动清理人物脚下自带的底部草坪斜线与孤立草丛',
    )
    parser.add_argument(
        '--order',
        default='',
        help='可选 1-based 重排索引列表（如 1,2,11,10,3,9,8,7,6,5,4,12）',
    )
    parser.add_argument(
        '--transparent-bg',
        action='store_true',
        help='输出外部透明、人物内部实心暖纸色的 RGBA PNG（避免 multiply 透穿背景）',
    )
    args = parser.parse_args()

    src_path = Path(args.input)
    if not src_path.exists():
        raise FileNotFoundError(f'找不到输入文件: {src_path}')

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    for old_file in out_dir.glob('frame_*.png'):
        old_file.unlink()

    with Image.open(src_path) as raw:
        sheet = raw.convert('L')

    sw, sh = sheet.size
    cell_w = sw / args.cols
    cell_h = sh / args.rows
    pad_x = cell_w * args.inset
    pad_y = cell_h * args.inset
    search_hw = max(8, int(round(cell_w * 0.08)))

    cells: list[Image.Image] = []
    bboxes: list[tuple[int, int, int, int] | None] = []

    for r in range(args.rows):
        y0 = int(round(r * cell_h))
        y1 = int(round((r + 1) * cell_h))
        if args.auto_gutter:
            splits = [0]
            for c in range(1, args.cols):
                splits.append(find_clean_split_x(sheet, c * cell_w, y0, y1, search_hw))
            splits.append(sw)
        else:
            splits = [int(round(c * cell_w)) for c in range(args.cols + 1)]

        for c in range(args.cols):
            left = int(round(splits[c] + pad_x))
            top = int(round(y0 + pad_y))
            right = int(round(splits[c + 1] - pad_x))
            bottom = int(round(y1 - pad_y))
            crop = sheet.crop((left, top, right, bottom))
            if args.flip_x:
                crop = ImageOps.mirror(crop)
            cleaned = clean_white_background(crop, args.white_cutoff)
            if args.strip_ground:
                cleaned = strip_ground_grass(cleaned)
            cells.append(cleaned)
            bboxes.append(compute_dark_bbox(cleaned))

    total_cells = len(cells)
    if args.order.strip():
        order = [int(x.strip()) for x in args.order.split(',') if x.strip()]
        if len(order) != total_cells or sorted(order) != list(range(1, total_cells + 1)):
            raise ValueError(f'--order 必须是 1..{total_cells} 的完整排列')
    else:
        order = list(range(1, total_cells + 1))

    ordered_cells = [cells[i - 1] for i in order]
    ordered_bboxes = [bboxes[i - 1] for i in order]

    max_span = 1
    max_bottom_ratio = 0.0
    for cell, bbox in zip(ordered_cells, ordered_bboxes):
        if bbox is not None:
            bw = bbox[2] - bbox[0]
            bh = bbox[3] - bbox[1]
            max_span = max(max_span, bw, bh)
            max_bottom_ratio = max(max_bottom_ratio, bbox[3] / cell.size[1])
        else:
            max_span = max(max_span, cell.size[0], cell.size[1])

    target_inner = int(round(args.size * 0.86))
    scale = target_inner / max_span
    bottom_margin = int(round(args.size * 0.04))

    for idx, (cell, bbox, src_idx) in enumerate(
        zip(ordered_cells, ordered_bboxes, order),
        start=1,
    ):
        canvas = Image.new('L', (args.size, args.size), 255)
        if bbox is None:
            canvas.convert('RGB').save(out_dir / f'frame_{idx:02d}.png', format='PNG')
            continue

        content = cell.crop(bbox)
        nw = max(1, int(round(content.size[0] * scale)))
        nh = max(1, int(round(content.size[1] * scale)))
        resized = content.resize((nw, nh), Image.Resampling.LANCZOS)

        ox = (args.size - nw) // 2

        if args.align == 'center':
            oy = (args.size - nh) // 2
        elif args.align == 'bottom':
            oy = args.size - bottom_margin - nh
        else:
            orig_dist_from_bottom = max(
                0.0,
                max_bottom_ratio * cell.size[1] - bbox[3],
            )
            scaled_lift = int(round(orig_dist_from_bottom * scale))
            oy = args.size - bottom_margin - nh - scaled_lift
            oy = max(4, min(args.size - nh - 4, oy))

        canvas.paste(resized, (ox, oy))
        out_path = out_dir / f'frame_{idx:02d}.png'
        if args.transparent_bg:
            make_exterior_transparent(canvas).save(out_path, format='PNG')
        else:
            canvas.convert('RGB').save(out_path, format='PNG')
        print(f'已输出: {out_path} <- 原格 {src_idx:02d} ({args.size}x{args.size}, oy={oy}, nh={nh})')


if __name__ == '__main__':
    main()
