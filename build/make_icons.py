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
print('icons ok')
