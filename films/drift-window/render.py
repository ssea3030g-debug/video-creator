# 표류 농장 · 창가 장면(실사풍). plate.png 한 장 위에 카메라·김·글씨·소리를 입혀 film.mp4를 만든다.
import subprocess, wave, numpy as np
from PIL import Image, ImageDraw, ImageFilter
W, H, FPS, DUR = 1920, 1080, 24, 10.0
rng = np.random.default_rng(7)
plate = np.asarray(Image.open('plate.png').convert('RGB'), np.float32)

def noise(cell):
    a = rng.random((H // cell + 2, W // cell + 2), np.float32)
    return np.asarray(Image.fromarray(a).resize((W, H), Image.BICUBIC), np.float32)

def ease(x):
    x = min(1.0, max(0.0, x)); return x * x * (3 - 2 * x)

# 김 서린 자리: 손끝 오른쪽의 흐릿한 타원
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
r = np.hypot((xx - 955) / 270, (yy - 435) / 175)
fog = np.clip(1.35 - r - (noise(40) - .5) * .5, 0, 1)
fog *= .50 + .16 * noise(3) + .10 * noise(14)

# '후프' 획순 (손글씨)
def circle(cx, cy, rx, ry):
    return [(cx + rx * np.cos(a), cy + ry * np.sin(a)) for a in np.linspace(-1.6, -1.6 - 6.4, 30)]
strokes = [
    [(866, 353), (872, 372)], [(830, 388), (912, 382)], circle(872, 416, 25, 19),
    [(814, 458), (930, 449)], [(874, 455), (869, 522)],
    [(968, 372), (1064, 364)], [(994, 374), (990, 440)], [(1036, 372), (1038, 437)],
    [(960, 445), (1074, 436)], [(948, 495), (1086, 482)],
]
def dense(s):
    out = []
    for (x0, y0), (x1, y1) in zip(s, s[1:]):
        n = max(2, int(np.hypot(x1 - x0, y1 - y0) / 4))
        for k in np.linspace(0, 1, n):
            x, y = x0 + (x1 - x0) * k, y0 + (y1 - y0) * k
            out.append((x + 1.6 * np.sin(y / 17), y + 1.6 * np.sin(x / 23)))
    return out
strokes = [dense(s) for s in strokes]
T0, spans, t = 2.6, [], 2.6
for s in strokes:
    d = .12 + len(s) * .011; spans.append((t, t + d)); t += d + .16

def writing(t):
    im = Image.new('L', (W, H), 0); g = ImageDraw.Draw(im); tip = None
    for s, (a, b) in zip(strokes, spans):
        if t <= a: break
        k = (t - a) / (b - a); n = max(2, int(len(s) * min(1, k)))
        g.line(s[:n], fill=255, width=15, joint='curve')
        for x, y in (s[0], s[n - 1]): g.ellipse((x - 8, y - 8, x + 8, y + 8), fill=255)
        if k < 1: tip = s[n - 1]
    return np.asarray(im.filter(ImageFilter.GaussianBlur(1.6)), np.float32) / 255, tip

# 물방울 흘러내림: 다 쓴 획 끝에서
drips = [(872, 524, 6.4, 62), (1038, 440, 7.3, 44)]
stars = [(int(x), int(y), rng.random() * 6.3) for x, y in zip(rng.integers(1690, 1900, 60), rng.integers(20, 330, 60))]

def frame(t):
    img = plate.copy()
    for x, y, p in stars:
        img[y:y + 2, x:x + 2] += 70 * max(0, np.sin(t * 2.2 + p))
    f = fog * ease((t - .6) / 2.0) * (1 - .45 * ease((t - 8.2) / 1.8))
    w, tip = writing(t)
    for x, y, a, length in drips:
        if t > a:
            n = int(length * ease((t - a) / 2.5))
            w[y:y + n, x - 2:x + 2] = np.maximum(w[y:y + n, x - 2:x + 2], .8)
    edge = np.asarray(Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
    clear = f * (1 - .97 * w)
    img = img * (1 - clear[..., None]) + np.array([122, 150, 186], np.float32) * clear[..., None]
    img += (np.clip(edge - w, 0, 1) * ease(f.max() * 2) * 130)[..., None] * np.array([.7, .85, 1.0], np.float32)
    img -= (w * 14)[..., None]
    if tip:
        g = np.exp(-((xx - tip[0]) ** 2 + (yy - tip[1]) ** 2) / 90); img += (g * 90)[..., None]
    # 황동 표찰 반짝임
    glint = max(0, 1 - abs(t - 8.0) / .45)
    if glint:
        g = np.exp(-((xx - 463) ** 2 / 260 + (yy - 615) ** 2 / 90)); img += (g * 150 * glint)[..., None] * np.array([1.0, .82, .35], np.float32)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    z = 1 + .11 * ease(t / DUR)                     # 천천히 다가가기
    cx, cy = 960 - 90 * ease(t / DUR), 540 - 45 * ease(t / DUR)
    im = im.transform((W, H), Image.AFFINE, (1 / z, 0, cx - W / 2 / z, 0, 1 / z, cy - H / 2 / z), Image.BICUBIC)
    out = np.asarray(im, np.float32)
    out = out + rng.normal(0, 2.2, (H // 2, W // 2)).repeat(2, 0).repeat(2, 1)[..., None]   # 필름 그레인
    out *= ease(t / 1.0) * (1 - ease((t - 9.1) / .9))
    return np.clip(out, 0, 255).astype(np.uint8)

def audio(path, sr=48000):
    n = int(sr * DUR); tt = np.arange(n) / sr
    low = np.convolve(rng.normal(0, 1, n), np.ones(400) / 400, 'same')
    a = .10 * np.sin(2 * np.pi * 55 * tt) + .05 * np.sin(2 * np.pi * 82.6 * tt) + .9 * low
    for s, (b, e) in zip(strokes, spans):          # 손가락 끽끽
        i, m = int(b * sr), int((e - b) * sr); u = np.arange(m) / sr
        f0 = 1250 + rng.random() * 500
        ph = 2 * np.pi * np.cumsum(f0 + 160 * np.sin(2 * np.pi * 31 * u) + 300 * u) / sr
        a[i:i + m] += .028 * np.sin(ph) * np.sin(np.pi * np.arange(m) / m) * (.6 + .4 * rng.random(m))
    for at, f in [(1.2, 293.66), (3.4, 440.0), (5.6, 349.23), (7.8, 329.63)]:   # D A F E
        i = int(at * sr); u = tt[:n - i]
        a[i:] += .09 * (np.sin(2 * np.pi * f * u) + .3 * np.sin(4 * np.pi * f * u)) * np.exp(-u * 1.1) * np.minimum(1, u * 40)
    a *= np.minimum(1, tt / .8) * np.minimum(1, (DUR - tt) / 1.0)
    a *= .7 / np.abs(a).max()
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((a * 32767).astype(np.int16).tobytes())

audio('mix.wav')
p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', 'mix.wav',
    '-c:v', 'libx264', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', 'film.mp4'], stdin=subprocess.PIPE)
for i in range(int(FPS * DUR)):
    p.stdin.write(frame(i / FPS).tobytes())
p.stdin.close(); assert p.wait() == 0
Image.fromarray(frame(7.9)).save('poster.jpg', quality=90)
