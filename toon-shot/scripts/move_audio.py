"""Footsteps, staff taps and ambience for the movement test, timed from src/move.json."""
import json, numpy as np, wave
from pathlib import Path
R = Path(__file__).resolve().parent.parent; m = json.loads((R / "src/move.json").read_text()); SR = 44100
n = int(m["dur"] * SR); t = np.arange(n) / SR; D, T, r = m["steps"] * m["step"], m["walkT"], .35; vel = D / (T - r)
d = np.where(t < r, vel * t * t / (2 * r), np.where(t > T - r, D - vel * np.maximum(T - t, 0) ** 2 / (2 * r), vel * (t - r / 2)))
def band(lo, hi, seed):
    f = np.fft.rfft(np.random.default_rng(seed).standard_normal(n)); q = np.fft.rfftfreq(n, 1 / SR); f *= np.exp(-((np.log(np.maximum(q, 1)) - np.log((lo * hi) ** .5)) / np.log(hi / lo)) ** 2 * 2); x = np.fft.irfft(f, n); return x / np.abs(x).max()
x = band(180, 900, 1) * .04 * (1 + .4 * np.sin(t * 1.3)); grit = band(500, 3500, 2)
for k in range(1, m["steps"] + 1):
    at = t[np.searchsorted(d, (k - .6) * m["step"])]
    if at >= m["cut"]: continue
    q = np.maximum(t - at, 0); on = t > at; x += on * (.30 * grit * np.exp(-q * 32) + .35 * np.exp(-q * 45) * np.sin(2 * np.pi * 85 * q))
    if k % 2 == 0: x += on * .28 * np.exp(-q * 55) * np.sin(2 * np.pi * 420 * q)
for i, b in enumerate(m["beats"]):
    q = np.maximum(t - b, 0); x += (t > b) * .28 * np.exp(-q * 22) * np.sin(2 * np.pi * (520 * 2 ** (i * 2 / 12)) * q)
x *= np.clip((m["dur"] - t) / .3, 0, 1); x = np.tanh(x * 1.3); x *= .8 / np.abs(x).max()
with wave.open(str(R / "public/move.wav"), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
