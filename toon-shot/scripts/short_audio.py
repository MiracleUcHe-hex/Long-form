"""Narration (Kokoro, free and local), music and sound for the full "The Backwards Thief" Short.
Mixed pacing: brisk set-up, slower for the reveal. usage: short_audio.py <kokoro folder>"""
import sys, json, subprocess, numpy as np, soundfile as sf
from pathlib import Path
from kokoro_onnx import Kokoro
R = Path(__file__).resolve().parent.parent; SR = 44100
F, M, W = 1.24, 1.12, 1.0  # fast, medium, slow
LINES = [  # shot, text, speed, pause after, level. Empty text = a beat without words
    (0, "This man breaks into the same house, every single night.", F, .22, 1), (1, "And he has never stolen a thing.", F, .40, 1),
    (2, "His name is Eli. He's the baker.", F, .25, 1), (3, "And the house belongs to Naomi. A widow, with three hungry boys.", F, .30, 1),
    (4, "One night, a neighbor spots him, climbing out of her window.", F, .34, 1), (5, "By morning, the whole village knows.", F, .16, 1), (5, "He robs a widow!", 1.18, .55, 1.15),
    (6, "They stop buying his bread.", F, .30, 1), (7, "Children throw figs at his door.", F, .28, 1), (8, "One boy misses, and hits the priest.", F, .62, 1),
    (9, "Eli hears it all.", 1.04, .35, .95), (9, "And he says nothing.", W, .75, .92),
    (10, "So they set a trap. Six men hide behind her wall.", F, .30, 1), (11, "Two fall asleep.", F, .28, 1), (11, "One brought snacks.", F, .55, 1),
    (12, "Midnight.", M, .42, .95), (13, "A lantern.", M, .36, .95), (14, "A hood.", M, .36, .95), (15, "And a big, heavy sack.", M, .45, .95),
    (16, "Got you!", 1.15, .22, 1.2), (16, "They rip it open.", F, .12, 1), (17, "", 0, .95, 0), (17, "Flour.", .88, .75, .95), (18, "Nobody moves.", .95, .95, .9),
    (19, "You're not taking it out, one whispers.", W, .35, .88), (19, "You're bringing it in.", .94, .75, .88),
    (20, "Every night, says Eli.", W, .28, .92), (20, "Since her husband died.", .94, .75, .92),
    (21, "We called you a thief! Why didn't you tell us?", 1.08, .55, 1.08), (22, "He looks at the dark window.", W, .6, .92),
    (23, "Because then she'd know.", .95, .4, .9), (23, "And she'd never look me in the eye again.", .93, .95, .9),
    (24, "Jesus said, When you do merciful deeds, don't let your left hand know what your right hand does.", 1.02, .45, 1), (25, "Then your Father, who sees in secret, will reward you openly.", 1.0, .8, 1),
    (26, "The next morning, Naomi stops at his stall.", M, .28, 1), (26, "I heard there's a thief.", 1.02, .4, .95), (27, "Eli goes pale.", M, .5, 1),
    (28, "Tell him, she smiles,", 1.04, .22, .95), (28, "we're out of salt.", .98, .35, .95), (29, "", 0, 1.9, 0)]
ko = Kokoro(f"{sys.argv[1]}/kokoro-v1.0.int8.onnx", f"{sys.argv[1]}/voices-v1.0.bin")
def say(s, sp):
    if not s: return np.zeros(1)
    a, sr = ko.create(s, voice="am_michael", speed=sp, lang="en-us"); n = int(len(a) * SR / sr); a = np.interp(np.arange(n) * sr / SR, np.arange(len(a)), a)
    on = np.where(np.abs(a) > .024 * np.abs(a).max())[0]; return a[max(0, on[0] - 400):on[-1] + 2500]
clips = [say(l[1], l[2]) for l in LINES]; at, x = [], .3
for c, l in zip(clips, LINES): at.append(x); x += len(c) / SR + l[3]
dur = round(x, 2); n = int(dur * SR); t = np.arange(n) / SR; v = np.zeros(n)
for c, a, l in zip(clips, at, LINES):
    if l[1]: k = int(a * SR); m = min(len(c), n - k); v[k:k + m] += c[:m] / np.sqrt(np.mean(c ** 2)) * .135 * l[4]
ns = LINES[-1][0] + 1; cuts = [0] + [round(next(a for a, l in zip(at, LINES) if l[0] == s) - (.02 if s in (17, 29) else .13), 3) for s in range(1, ns)]; end = cuts[1:] + [dur]
line = lambda s, j=0: [a for a, l in zip(at, LINES) if l[0] == s][j]
rg = np.random.default_rng
def band(lo, hi, seed, m=n):
    f = np.fft.rfft(rg(seed).standard_normal(m)); q = np.maximum(np.fft.rfftfreq(m, 1 / SR), 1); y = np.fft.irfft(f * np.exp(-((np.log(q) - np.log((lo * hi) ** .5)) / np.log(hi / lo)) ** 2 * 2), m); return y / np.abs(y).max()
fx = np.zeros(n)
def put(q, y, g=1.):  # drop a short sound at time q
    k = int(q * SR)
    if k < 0: y = y[-k:]; k = 0
    m = min(len(y), n - k)
    if m > 0: fx[k:k + m] += y[:m] * g
T = lambda d: np.arange(int(d * SR)) / SR
def thud(q, g, lo=60): d = T(.6); put(q, np.exp(-d * 9) * np.sin(2 * np.pi * (lo * d + 5 * (1 - np.exp(-d * 25)))), g)
def step(q, g=.07, s=0): d = T(.18); put(q, band(300, 1800, 100 + s, len(d)) * np.exp(-d * 30), g)
def whoosh(q, g=.2, w=.11): d = T(w * 6); put(q - w * 3, band(500, 3500, 3, len(d)) * np.exp(-((d - w * 3) / w) ** 2), g)
def pop(q, f=500, g=.12): d = T(.12); put(q, np.sin(2 * np.pi * (f * d + f * 2.5 * d ** 2)) * np.exp(-d * 35), g)
def pluck(q, f, g, br=1.): d = T(1.6); put(q, sum(np.exp(-d * (3.4 + 3 * h) * br) * np.sin(2 * np.pi * f * h * d) / h ** 1.4 for h in range(1, 6)), g)
box = lambda a, b, r=.12: np.clip((t - a) / r, 0, 1) * np.clip((b - t) / r, 0, 1)
nights = [(-1, cuts[2]), (cuts[4], cuts[5]), (cuts[10], cuts[26])]; night = sum(box(a, b) for a, b in nights)
hush = 1 - box(cuts[17] + .1, line(19) - .1, .3)  # everything stops when the flour lands
fx += (band(180, 900, 1) * .018 + night * .014 * np.sin(2 * np.pi * 4300 * t) * np.clip(np.sin(2 * np.pi * 17 * t), 0, 1) * (np.sin(2 * np.pi * 1.4 * t) > -.2)) * hush
def bird(q, k): d = T(.24); put(q, np.exp(-((d - .12) / .035) ** 2) * np.sin(2 * np.pi * ((2900 + 350 * (k * 7 % 3)) * d + 7000 * (d - .12) ** 2)), .02)
for k, q in enumerate(np.arange(.4, dur, 1.35)):
    if np.interp(q, t, night) < .1: bird(q, k)
for s in (2, 4, 5, 10, 26): whoosh(cuts[s])
# shot 0: tiptoe (same walk as Short.tsx, squeezed into the shorter shot)
OD = [3.698, 2.117, 2.424, 4.607, 3.585, 4.339]; ws = [(end[i] - cuts[i]) / OD[i] for i in range(6)]
N_, ST, TT, RA = 6, .38, 2.7, .35; vel = N_ * ST / (TT - RA); g_ = np.arange(0, TT, .002); dist = np.where(g_ < RA, vel * g_ ** 2 / (2 * RA), np.where(g_ > TT - RA, N_ * ST - vel * (TT - g_) ** 2 / (2 * RA), vel * (g_ - RA / 2)))
for k in range(1, N_ + 1): step((.1 + g_[np.searchsorted(dist, min(N_ * ST - 1e-3, (k - .6) * ST))]) * ws[0], .07, k)
def creak(q, L=.45, g=.05): d = T(L); put(q, np.sign(np.sin(2 * np.pi * (70 * d + 60 * d ** 2))) * band(600, 2500, 5, len(d)) * np.clip(d / .08, 0, 1) * np.clip((L - d) / .1, 0, 1), g)
creak(cuts[1] + .15); creak(cuts[4] + 1.0 * ws[4])
murmur = sum(band(180 + 60 * i, 500 + 160 * i, 20 + i) * np.clip(np.sin(2 * np.pi * (2.1 + .43 * i) * t + i), 0, 1) for i in range(5)); fx += murmur * (.05 * box(cuts[5], cuts[6]) + .02 * box(cuts[6], cuts[7]) + .03 * box(cuts[26], dur))
def splat(q, g=.2): d = T(.22); put(q, band(200, 1400, 31, len(d)) * np.exp(-d * 24) + .7 * np.sin(2 * np.pi * (150 * d - 180 * d ** 2)) * np.exp(-d * 28), g)
def meow(q, g=.05, up=1.): d = T(.55); f = 520 * up + 260 * np.sin(np.pi * np.clip(d / .55, 0, 1)); p = 2 * np.pi * np.cumsum(f) / SR; put(q, (np.sin(p) + .5 * np.sin(2 * p) + .25 * np.sin(3 * p)) * np.sin(np.pi * d / .55) ** .7, g)
EV = {}  # moments the picture has to hit, in seconds
EV["figs"] = [round(cuts[7] + a, 3) for a in (.55, 1.0, 1.45)]
for q in EV["figs"]: whoosh(q - .16, .06, .05); splat(q, .15)
EV["priest"] = round(line(8) + (len(clips[[l[0] for l in LINES].index(8)]) / SR) - .42, 3); splat(EV["priest"], .3); pop(EV["priest"] + .1, 900, .05)
meow(line(9, 1) - .42, .035)
for i in range(6): pop(line(10) + 1.15 + i * .13, 330 + 55 * i, .07)
for q in np.arange(cuts[11] + .1, cuts[12] - .3, 1.25): d = T(.8); put(q, band(90, 420, 41, len(d)) * np.sin(np.pi * d / .8) ** 2 * (.6 + .4 * np.sign(np.sin(2 * np.pi * 34 * d))), .09)  # snoring
for i in range(5): step(line(11, 1) + .15 + i * .2, .06, 60 + i)  # munching
for i, q in enumerate(np.arange(cuts[12] + .2, cuts[16] - .4, .52)): step(q, .06, 20 + i)
heart = lambda q, g=.3: (thud(q, g, 48), thud(q + .17, g * .7, 44))
for s in (13, 14, 15): heart(cuts[s] + .02, .22)
thud(cuts[16] + .05, .5, 55); whoosh(cuts[16] + .08, .25)
EV["rip"] = round(line(16, 1) + .55, 3); L = max(.25, cuts[17] - EV["rip"]); d = T(L); put(EV["rip"], band(900, 6000, 51, len(d)) * (.5 + .5 * np.sign(np.sin(2 * np.pi * 46 * d))) * np.clip(d / .05, 0, 1), .16)
d = T(1.6); put(cuts[17], band(120, 1600, 61, len(d)) * np.exp(-d * 3.2), .42); thud(cuts[17], .6, 50)  # flour burst
for i in range(6): d = T(.3); put(line(17, 1) + .9 + i * .33, band(2500, 7000, 70 + i, len(d)) * np.exp(-d * 18), .012)  # settling
EV["sneeze"] = round(line(18) + 1.0, 3); d = T(.18); put(EV["sneeze"], band(1500, 6000, 81, len(d)) * np.exp(-d * 22), .10)
for i, q in enumerate(np.arange(cuts[25] + .3, end[25] - .6, .4)): step(q, .035, 40 + i)
pop(line(28, 1) + .1, 700, .03); meow(cuts[29] + .55, .05, 1.1)
# music: plucked strings that thin out for the confession, a warm pad under the verse, and a brighter key at the end
SC = [146.8, 174.6, 196, 220, 261.6, 293.7]; PAT = [0, 3, 1, 3, 2, 4, 3, 1]
def tune(a, b, tr=1., g=.05, st=.38):
    k, q = 0, a
    while q < b - .1: pluck(q, SC[PAT[k % 8]] * tr, g * (.65 if k % 4 else 1)); q += st; k += 1
U = 2 ** (5 / 12); tune(.05, cuts[2], 1, .05, .38); tune(cuts[2], cuts[4], U, .05, .36); tune(cuts[4], cuts[5], 1, .05, .36); tune(cuts[5], cuts[9], U, .05, .33); tune(cuts[9] + .1, cuts[10] - .5, 1, .045, .76); tune(cuts[10], cuts[12], 1, .05, .33); tune(cuts[12], cuts[16], .75, .04, .52)
MAJ = [174.6, 220, 261.6, 349.2, 440, 523.3]
def pad(a, b, fs, g): 
    global fx; e = np.clip((t - a) / 1.2, 0, 1) * np.clip((b - t) / 1.2, 0, 1)
    for f in fs: fx = fx + g * e * (np.sin(2 * np.pi * f * t + .6 * np.sin(2 * np.pi * 4.6 * t)) + .4 * np.sin(2 * np.pi * f * 1.003 * t) + .25 * np.sin(4 * np.pi * f * t))
pad(cuts[20] - .3, cuts[22] + .6, [146.8, 220, 261.6], .009); pad(cuts[22] - .3, cuts[24] + .5, [116.5, 174.6, 293.7], .010); mid = (cuts[24] + cuts[25]) / 2
pad(cuts[24] - .2, mid + .6, [174.6, 220, 261.6], .011); pad(mid - .4, cuts[25] + .8, [146.8, 233.1, 293.7], .011); pad(cuts[25] - .2, cuts[26] + .5, [174.6, 261.6, 349.2, 440], .011)
for a, b, s in ((cuts[20], cuts[24], 1.05), (cuts[24], cuts[26], .62)):
    for k, q in enumerate(np.arange(a + .2, b - .3, s)): pluck(q, (MAJ if a == cuts[24] else SC)[[0, 2, 3, 2, 4, 3, 5, 3][k % 8]], .032, .7)
k = 0; q = cuts[26]
while q < dur - 1.1:
    if not cuts[27] - .02 < q < cuts[28] - .05: pluck(q, MAJ[[0, 2, 3, 2, 4, 2, 3, 5][k % 8]], .05 if k % 4 == 0 else .034)
    q += .33; k += 1
for h, f in enumerate([349.2, 440, 523.3, 698.5]): pluck(dur - 1.15 + h * .07, f, .06, .6)
for q in (.02, cuts[4] + .02): d = T(1.4); put(q, np.exp(-d * 3) * np.sin(2 * np.pi * (50 * d + 6 * (1 - np.exp(-d * 6)))), .22)
e = np.sqrt(np.convolve(v ** 2, np.ones(1470) / 1470, "same")); duck = 1 - .35 * np.clip(np.convolve(e, np.ones(8000) / 8000, "same") / .1, 0, 1)
mix = np.tanh((v + fx * .8 * duck) * 1.1) * np.clip((dur - t) / .4, 0, 1); sf.write(R / "public/raw.wav", mix / np.abs(mix).max() * .9, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(R / "public/raw.wav"), "-af", "loudnorm=I=-14.5:TP=-1.5:LRA=11", "-ar", str(SR), str(R / "public/short.wav")], check=True); (R / "public/raw.wav").unlink()
env = [round(float(min(1, e[min(n - 1, int(i / 24 * SR))] / .2)), 2) for i in range(int(dur * 24) + 2)]
L2 = {}
for a, l, c in zip(at, LINES, clips): L2.setdefault(l[0], []).append([round(a, 3), round(a + len(c) / SR, 3)])
(R / "src/short.json").write_text(json.dumps(dict(dur=dur, cuts=cuts, lines=[L2[i] for i in range(ns)], ev=EV, env=env)))
print(dur, EV); print([(i, c, round(e_ - c, 2)) for i, (c, e_) in enumerate(zip(cuts, end))])
