"""Generate the two PWA PNG icons with Python standard library only."""

import math
import os
import struct
import zlib

OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def png(path, size):
    bg = (28, 78, 216)
    bg2 = (79, 140, 255)
    white = (255, 255, 255)
    rows = []
    r = size * 0.22
    x0, y0, x1, y1 = size * 0.19, size * 0.31, size * 0.81, size * 0.70
    stripe_y0, stripe_y1 = size * 0.418, size * 0.485
    bar_x0, bar_x1 = size * 0.258, size * 0.455
    bar_y0, bar_y1 = size * 0.567, size * 0.611
    stroke = size * 0.05
    for y in range(size):
        row = bytearray()
        for x in range(size):
            t = (x + y) / (2 * size)
            c = tuple(int(bg[i] * (1 - t) + bg2[i] * t) for i in range(3))
            cx = min(max(x, r), size - r)
            cy = min(max(y, r), size - r)
            if (x - cx) ** 2 + (y - cy) ** 2 > r * r:
                c = (244, 246, 251)
            else:
                ox = min(max(x, x0 + r * 0.28), x1 - r * 0.28)
                oy = min(max(y, y0 + r * 0.28), y1 - r * 0.28)
                math.hypot(x - ox, y - oy)
                in_outer = x0 <= x <= x1 and y0 <= y <= y1
                if in_outer and (x < x0 + stroke or x > x1 - stroke or y < y0 + stroke or y > y1 - stroke):
                    c = white
                if stripe_y0 <= y <= stripe_y1 and x0 + stroke <= x <= x1 - stroke:
                    c = white
                if bar_y0 <= y <= bar_y1 and bar_x0 <= x <= bar_x1:
                    c = white
            row.extend(c)
        rows.append(bytes(row))

    raw = b"".join(b"\x00" + row for row in rows)

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    with open(os.path.join(OUT, path), "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    png("icon-192.png", 192)
    png("icon-512.png", 512)
    print("icons generated")
