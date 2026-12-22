# 렌즈 번짐·비네트·필름 그레인. python post.py 입력.png 출력.png [시드]
import sys, numpy as np
from PIL import Image, ImageFilter
a = np.asarray(Image.open(sys.argv[1]).convert('RGB'), np.float32) / 255; h, w = a.shape[:2]; rng = np.random.default_rng(int(sys.argv[3]) if len(sys.argv) > 3 else 0)
hi = np.clip(a - .80, 0, 1) * 5; hi *= hi.max(2, keepdims=True); im = Image.fromarray((np.clip(hi, 0, 1) * 255).astype(np.uint8))
for r, k in ((w / 240, .10), (w / 60, .06)): a = 1 - (1 - a) * (1 - k * np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255)
y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]; a *= (1 - .20 * (x * x + y * y)[..., None] ** 1.3)
g = Image.fromarray(rng.normal(0, 1, (h, w)).astype(np.float32)).filter(ImageFilter.BoxBlur(0)); g = np.asarray(g) * .6 + np.asarray(Image.fromarray(rng.normal(0, 1, (h // 2 + 1, w // 2 + 1)).astype(np.float32)).resize((w, h), Image.BICUBIC)) * .6
a += g[..., None] * .013 * (1.1 - a)
Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(sys.argv[2])
