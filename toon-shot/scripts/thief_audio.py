"""Narration (Kokoro, free and local) and sound for "The Backwards Thief" preview. usage: thief_audio.py <kokoro folder>"""
import sys, json, subprocess, numpy as np, soundfile as sf
from pathlib import Path
from kokoro_onnx import Kokoro
R = Path(__file__).resolve().parent.parent; SR = 44100
LINES = [  # shot, text, pause after
    (0, "This man breaks into the same house, every single night.", .30),
    (1, "And he has never stolen a thing.", .55),
    (2, "His name is Eli. He's the baker.", .35),
    (3, "And the house belongs to Naomi. A widow, with three hungry boys.", .45),
    (4, "One night, a neighbor spots him, climbing out of her window.", .50),
    (5, "By morning, the whole village knows.", .22),
    (5, "He robs a widow!", 1.0)]
ko = Kokoro(f"{sys.argv[1]}/kokoro-v1.0.int8.onnx", f"{sys.argv[1]}/voices-v1.0.bin")
def say(s, sp):
    a, sr = ko.create(s, voice="am_michael", speed=sp, lang="en-us"); n = int(len(a) * SR / sr); a = np.interp(np.arange(n) * sr / SR, np.arange(len(a)), a)
    on = np.where(np.abs(a) > .012 * np.abs(a).max() * 2)[0]; return a[max(0, on[0] - 400):on[-1] + 2500]
clips = [say(t, 1.14 if i == 6 else 1.06) for i, (_, t, _) in enumerate(LINES)]
at, x = [], .35
for c, (_, _, p) in zip(clips, LINES): at.append(x); x += len(c) / SR + p
dur = round(x, 2); n = int(dur * SR); t = np.arange(n) / SR; v = np.zeros(n)
for c, a, i in zip(clips, at, range(9)): k = int(a * SR); m = min(len(c), n - k); v[k:k + m] += c[:m] / np.sqrt(np.mean(c ** 2)) * (.135 if i < 6 else .16)
cuts = [0] + [round(next(a for a, l in zip(at, LINES) if l[0] == s) - .14, 3) for s in range(1, 6)]
def band(lo, hi, seed):
    f = np.fft.rfft(np.random.default_rng(seed).standard_normal(n)); q = np.maximum(np.fft.rfftfreq(n, 1 / SR), 1)
    y = np.fft.irfft(f * np.exp(-((np.log(q) - np.log((lo * hi) ** .5)) / np.log(hi / lo)) ** 2 * 2), n); return y / np.abs(y).max()
box = lambda a, b: np.clip((t - a) / .12, 0, 1) * np.clip((b - t) / .12, 0, 1)
night = box(-1, cuts[2]) + box(cuts[4], cuts[5]); day = 1 - night
hit = lambda q, k: np.where(t > q, np.exp(-np.maximum(t - q, 0) * k), 0)
fx = band(180, 900, 1) * .02 + night * .016 * np.sin(2 * np.pi * 4300 * t) * np.clip(np.sin(2 * np.pi * 17 * t), 0, 1) * (np.sin(2 * np.pi * 1.4 * t) > -.2)
for k, q in enumerate(np.arange(cuts[2] + .4, dur, 1.35)):  # birds by day
    f0 = 2900 + 350 * (k * 7 % 3); fx += day * .02 * np.exp(-((t - q) / .035) ** 2) * np.sin(2 * np.pi * (f0 * t + 7000 * (t - q) ** 2))
for c in (cuts[2], cuts[4], cuts[5]): fx += .20 * band(500, 3500, 3) * np.exp(-((t - c) / .11) ** 2)
N, STEP, T, RAMP, T0 = 6, .38, 2.7, .35, .1  # tiptoe, same walk as Thief.tsx
vel = N * STEP / (T - RAMP); tt = np.clip(t - T0, 0, T); dist = np.where(tt < RAMP, vel * tt ** 2 / (2 * RAMP), np.where(tt > T - RAMP, N * STEP - vel * (T - tt) ** 2 / (2 * RAMP), vel * (tt - RAMP / 2)))
for k in range(1, N + 2): q = t[np.searchsorted(dist, min(N * STEP - 1e-3, (k - .6) * STEP))]; fx += .07 * band(300, 1800, int(q * 100)) * hit(q, 30)
for q in (cuts[1] + .15, cuts[4] + 1.0): fx += .05 * box(q, q + .45) * np.sign(np.sin(2 * np.pi * (70 * (t - q) + 60 * (t - q) ** 2))) * band(600, 2500, 5)  # creak
murmur = sum(band(180 + 60 * i, 500 + 160 * i, 20 + i) * np.clip(np.sin(2 * np.pi * (2.1 + .43 * i) * t + i), 0, 1) for i in range(5)); fx += box(cuts[5], dur + 1) * murmur * .05
def pluck(q, f, g):  # soft plucked string
    global fx; d = np.maximum(t - q, 0); fx += (t > q) * g * sum(np.exp(-d * (4 + 3 * h)) * np.sin(2 * np.pi * f * h * d) / h ** 1.4 for h in range(1, 6))
SC = [146.8, 174.6, 196, 220, 261.6, 293.7]; PAT = [0, 3, 1, 3, 2, 4, 3, 1]; q, k = .1, 0
while q < dur - .8: pluck(q, SC[PAT[k % 8]] * (1 if np.interp(q, t, night) > .5 else 2 ** (5 / 12)), .035 if k % 4 else .055); q += .42; k += 1
for q in (cuts[0] + .02, cuts[4] + .02): d = np.maximum(t - q, 0); fx += .22 * (t > q) * np.exp(-d * 3) * np.sin(2 * np.pi * (50 * d + 6 * (1 - np.exp(-d * 6))))
mix = np.tanh((v + fx * .8) * 1.1) * np.clip((dur - t) / .3, 0, 1); sf.write(R / "public/raw.wav", mix / np.abs(mix).max() * .9, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(R / "public/raw.wav"), "-af", "loudnorm=I=-14.5:TP=-1.3:LRA=9", "-ar", str(SR), str(R / "public/thief.wav")], check=True); (R / "public/raw.wav").unlink()
e = np.sqrt(np.convolve(v ** 2, np.ones(1470) / 1470, "same")); env = [round(float(min(1, e[min(n - 1, int(i / 24 * SR))] / .2)), 2) for i in range(int(dur * 24) + 1)]
(R / "src/thief.json").write_text(json.dumps(dict(dur=dur, cuts=cuts, lines=[round(a, 3) for a in at], env=env))); print(dur, cuts, [round(a, 2) for a in at])
