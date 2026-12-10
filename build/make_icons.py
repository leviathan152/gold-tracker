import os, struct, zlib

ROOT = os.path.dirname(os.path.abspath(__file__))

def write_png(path, w, h, buf):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes(buf[y * w * 4:(y + 1) * w * 4]) for y in range(h))
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(png)

def blank(w, h):
    return bytearray(w * h * 4)

def put(buf, w, h, x, y, rgba):
    if x < 0 or y < 0 or x >= w or y >= h:
        return
    i = (y * w + x) * 4
    buf[i:i + 4] = bytes(rgba)

def fill_round_rect(buf, w, h, x0, y0, x1, y1, radius, rgba):
    for y in range(y0, y1):
        for x in range(x0, x1):
            dx = 0
            dy = 0
            if x < x0 + radius and y < y0 + radius:
                dx, dy = x0 + radius - x, y0 + radius - y
            elif x >= x1 - radius and y < y0 + radius:
                dx, dy = x - (x1 - radius - 1), y0 + radius - y
            elif x < x0 + radius and y >= y1 - radius:
                dx, dy = x0 + radius - x, y - (y1 - radius - 1)
            elif x >= x1 - radius and y >= y1 - radius:
                dx, dy = x - (x1 - radius - 1), y - (y1 - radius - 1)
            if dx or dy:
                if dx * dx + dy * dy > radius * radius:
                    continue
            put(buf, w, h, x, y, rgba)

def ingot(buf, w, h, rgba, scale=1):
    cx, cy = w / 2, h / 2 + 0.5 * scale
    top = cy - 4.2 * scale
    bot = cy + 5.2 * scale
    for y in range(int(top), int(bot)):
        t = (y - top) / max(1, bot - top)
        half = (5.2 + t * 3.4) * scale
        y0 = int(y)
        for x in range(int(cx - half), int(cx + half)):
            put(buf, w, h, x, y0, rgba)
    ridge = int(cy - 0.4 * scale)
    for x in range(int(cx - 4.2 * scale), int(cx + 4.2 * scale)):
        put(buf, w, h, x, ridge, (0, 0, 0, 0) if rgba[0] == 0 else (rgba[0], rgba[1], rgba[2], max(0, rgba[3] - 80)))

def tray(size):
    buf = blank(size, size)
    s = size / 22
    ingot(buf, size, size, (0, 0, 0, 255), s)
    return buf

def fill_circle(buf, w, h, cx, cy, r, rgba):
    r2 = r * r
    for y in range(h):
        for x in range(w):
            if (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r2:
                put(buf, w, h, x, y, rgba)

def fill_tri(buf, w, h, pts, rgba):
    (ax, ay), (bx, by), (cx, cy) = pts
    minx = max(0, int(min(ax, bx, cx)))
    maxx = min(w - 1, int(max(ax, bx, cx)) + 1)
    miny = max(0, int(min(ay, by, cy)))
    maxy = min(h - 1, int(max(ay, by, cy)) + 1)
    def side(px, py, x1, y1, x2, y2):
        return (px - x1) * (y2 - y1) - (py - y1) * (x2 - x1)
    for y in range(miny, maxy + 1):
        for x in range(minx, maxx + 1):
            px, py = x + 0.5, y + 0.5
            e0 = side(px, py, bx, by, cx, cy)
            e1 = side(px, py, cx, cy, ax, ay)
            e2 = side(px, py, ax, ay, bx, by)
            if (e0 >= 0 and e1 >= 0 and e2 >= 0) or (e0 <= 0 and e1 <= 0 and e2 <= 0):
                put(buf, w, h, x, y, rgba)

def arrow_icon(size, disc, up):
    buf = blank(size, size)
    s = size / 22
    fill_circle(buf, size, size, size / 2, size / 2, 9.2 * s, disc)
    white = (255, 255, 255, 255)
    cx = size / 2
    if up:
        fill_tri(buf, size, size, [(cx, 4.2 * s), (cx - 5.2 * s, 12.2 * s), (cx + 5.2 * s, 12.2 * s)], white)
        fill_round_rect(buf, size, size, int(cx - 1.7 * s), int(10.6 * s), int(cx + 1.7 * s), int(17.4 * s), max(1, int(s)), white)
    else:
        fill_tri(buf, size, size, [(cx, 17.6 * s), (cx - 5.2 * s, 9.6 * s), (cx + 5.2 * s, 9.6 * s)], white)
        fill_round_rect(buf, size, size, int(cx - 1.7 * s), int(4.6 * s), int(cx + 1.7 * s), int(11.2 * s), max(1, int(s)), white)
    return buf

def flat_icon(size):
    buf = blank(size, size)
    s = size / 22
    fill_circle(buf, size, size, size / 2, size / 2, 9.2 * s, (142, 142, 147, 255))
    fill_round_rect(buf, size, size, int(5.2 * s), int(9.6 * s), int(16.8 * s), int(12.4 * s), max(1, int(1.2 * s)), (255, 255, 255, 255))
    return buf

def gold_icon(size):
    buf = blank(size, size)
    ingot(buf, size, size, (255, 196, 40, 255), size / 22)
    return buf

def alert_icon(size, alpha):
    buf = blank(size, size)
    s = size / 22
    fill_circle(buf, size, size, size / 2, size / 2, 9.2 * s, (255, 149, 0, alpha))
    white = (255, 255, 255, alpha)
    cx = size / 2
    fill_round_rect(buf, size, size, int(cx - 1.5 * s), int(4.4 * s), int(cx + 1.5 * s), int(13.2 * s), max(1, int(s)), white)
    fill_circle(buf, size, size, cx, 16.4 * s, 1.55 * s, white)
    return buf

def dock():
    w = h = 512
    buf = blank(w, h)
    fill_round_rect(buf, w, h, 24, 24, 488, 488, 108, (28, 28, 30, 255))
    # gold ingot
    cx, top, bot = 256, 150, 300
    for y in range(top, bot):
        t = (y - top) / (bot - top)
        half = 92 + t * 58
        shade = int(210 + (1 - t) * 40)
        for x in range(int(cx - half), int(cx + half)):
            put(buf, w, h, x, y, (shade, int(shade * 0.72), 32, 255))
    for x in range(168, 344):
        put(buf, w, h, x, 214, (255, 214, 90, 230))
    # chart line
    pts = [(120, 390), (180, 360), (230, 372), (290, 330), (350, 300), (400, 250)]
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        steps = max(abs(x1 - x0), abs(y1 - y0))
        for s in range(steps + 1):
            t = s / max(1, steps)
            x = int(x0 + (x1 - x0) * t)
            y = int(y0 + (y1 - y0) * t)
            for dy in range(-4, 5):
                for dx in range(-4, 5):
                    if dx * dx + dy * dy <= 16:
                        put(buf, w, h, x + dx, y + dy, (48, 209, 88, 255))
    return buf

write_png(os.path.join(ROOT, 'trayTemplate.png'), 22, 22, tray(22))
write_png(os.path.join(ROOT, 'trayTemplate@2x.png'), 44, 44, tray(44))
write_png(os.path.join(ROOT, 'icon.png'), 512, 512, dock())
pairs = {
    'trayUp': lambda n: arrow_icon(n, (255, 59, 48, 255), True),
    'trayDown': lambda n: arrow_icon(n, (48, 209, 88, 255), False),
    'trayFlat': flat_icon,
    'trayGold': gold_icon,
    'trayAlert': lambda n: alert_icon(n, 255),
    'trayAlertDim': lambda n: alert_icon(n, 90),
}
for name, draw in pairs.items():
    write_png(os.path.join(ROOT, name + '.png'), 22, 22, draw(22))
    write_png(os.path.join(ROOT, name + '@2x.png'), 44, 44, draw(44))
print('icons ok')
