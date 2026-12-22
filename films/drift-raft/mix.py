# 파도·바람·삐걱임·종소리를 합성해 mix.wav 저장
import wave, numpy as np
sr, D = 48000, 5.0; n = int(sr * D); t = np.arange(n) / sr; rng = np.random.default_rng(3)
def low(x, k): return np.convolve(x, np.ones(k) / k, 'same')
a = 2.2 * low(rng.normal(0, 1, n), 120) * (.55 + .45 * np.sin(2 * np.pi * .34 * t - 1)) ** 2 + .10 * low(rng.normal(0, 1, n), 9) * (.5 + .5 * np.sin(2 * np.pi * .34 * t - 1.4)) ** 6
for at in (1.1, 3.6):   # 뗏목 삐걱
    u = np.arange(int(.35 * sr)) / sr; i = int(at * sr)
    a[i:i + len(u)] += .035 * np.sign(np.sin(2 * np.pi * np.cumsum(70 + 40 * u) / sr)) * np.sin(np.pi * u / .35) * low(rng.random(len(u)), 30)
for at, f in ((.6, 293.66), (2.2, 440), (3.6, 293.66)):
    i = int(at * sr); u = t[:n - i]; a[i:] += .08 * (np.sin(2*np.pi*f*u) + .25*np.sin(2*np.pi*2.76*f*u)*np.exp(-3*u)) * np.exp(-1.3*u) * np.minimum(1, u*60)
a *= np.minimum(1, t / .4) * np.minimum(1, (D - t) / .6); a *= .7 / np.abs(a).max()
with wave.open('mix.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((a * 32767).astype(np.int16).tobytes())
