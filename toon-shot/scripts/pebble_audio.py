"""Music and sound for "The Last Pebble", laid under the voice from pebble_voice.py. usage: pebble_audio.py [last shot]"""
import sys, json, subprocess, numpy as np, soundfile as sf
from pathlib import Path
R = Path(__file__).resolve().parent.parent; SR = 44100; J = json.loads((R / "src/pebble-voice.json").read_text()); C = J["cuts"] + [J["dur"]]
last = int(sys.argv[1]) if len(sys.argv) > 1 else 13; dur = C[last + 1]; n = int(dur * SR); t = np.arange(n) / SR; v = sf.read(R / "public/pebble-voice.wav")[0][:n]; fx = np.zeros(n)
W = [w for l in J["lines"] for w in l["words"]]; word = lambda k, w: next(q[1] for q in W if C[k] - .12 <= q[1] < C[k + 1] and q[0].startswith(w))
T = lambda d: np.arange(int(d * SR)) / SR
def band(lo, hi, seed, m=n):
    f = np.fft.rfft(np.random.default_rng(seed).standard_normal(m)); q = np.maximum(np.fft.rfftfreq(m, 1 / SR), 1); y = np.fft.irfft(f * np.exp(-((np.log(q) - np.log((lo * hi) ** .5)) / np.log(hi / lo)) ** 2 * 2), m); return y / np.abs(y).max()
def put(q, y, g=1.):
    k = int(q * SR)
    if k < 0: y = y[-k:]; k = 0
    m = min(len(y), n - k)
    if m > 0: fx[k:k + m] += y[:m] * g
def thud(q, g, lo=60): d = T(.6); put(q, np.exp(-d * 9) * np.sin(2 * np.pi * (lo * d + 5 * (1 - np.exp(-d * 25)))), g)
def step(q, g=.06, s=0): d = T(.18); put(q, band(300, 1800, 100 + s, len(d)) * np.exp(-d * 30), g)
def whoosh(q, g=.18, w=.10): d = T(w * 6); put(q - w * 3, band(500, 3500, 3, len(d)) * np.exp(-((d - w * 3) / w) ** 2), g)
def pop(q, f=500, g=.12): d = T(.12); put(q, np.sin(2 * np.pi * (f * d + f * 2.5 * d ** 2)) * np.exp(-d * 35), g)
def pluck(q, f, g, br=1.): d = T(1.6); put(q, sum(np.exp(-d * (3.4 + 3 * h) * br) * np.sin(2 * np.pi * f * h * d) / h ** 1.4 for h in range(1, 6)), g)
def clink(q, g=.30, s=0, hollow=0.):  # stone on stones in a clay jar: a knock, two bounces and the pot's own ring
    for i, (dt, a) in enumerate(((0, 1), (.075, .45), (.125, .22))):
        d = T(.22); r = np.random.default_rng(s * 9 + i); put(q + dt, sum(np.exp(-d * z) * np.sin(2 * np.pi * f * r.uniform(.96, 1.04) * d) * b for f, z, b in ((1850, 60, 1), (3120, 75, .6), (4700, 95, .35))) + .5 * band(1500, 7000, 200 + i, len(d)) * np.exp(-d * 160), g * a)
    d = T(.5); put(q, np.exp(-d * 11) * np.sin(2 * np.pi * (265 - 40 * hollow) * d), g * (.45 + .4 * hollow))
box = lambda a, b, r=.12: np.clip((t - a) / r, 0, 1) * np.clip((b - t) / r, 0, 1)
fx += band(180, 900, 1) * .016
for k, q in enumerate(np.arange(.5, dur, 1.45)): d = T(.24); put(q, np.exp(-((d - .12) / .035) ** 2) * np.sin(2 * np.pi * ((2900 + 350 * (k * 7 % 3)) * d + 7000 * (d - .12) ** 2)), .016)
for s in (5, 8, 10, 12): whoosh(C[s])
murmur = sum(band(180 + 60 * i, 500 + 160 * i, 20 + i) * np.clip(np.sin(2 * np.pi * (2.1 + .43 * i) * t + i), 0, 1) for i in range(5)); fx += murmur * (.018 * box(C[1], C[3]) + .02 * box(C[5], C[6]) + .035 * box(C[12], C[13]))
d = T(1.4); put(.02, np.exp(-d * 3) * np.sin(2 * np.pi * (50 * d + 6 * (1 - np.exp(-d * 6)))), .22)
pop(word(3, "number") + .02, 700, .10); [pop(C[3] + .25 + i / 5.5, 420 + 40 * i, .035) for i in range(4)]
for i in range(6): d = T(.13); put(C[4] + .04 + i * .15, band(1800, 6000, 60 + i, len(d)) * np.sin(np.pi * d / .13) ** .6, .05)  # chalk
thud(C[5] + .12, .12, 150); hit = word(6, "wronged") + .02
for i in range(4): step(C[6] + .05 + i * .3, .05, i)
d = T(.2); put(hit, band(250, 2200, 44, len(d)) * np.exp(-d * 32), .32); thud(hit, .25, 85); clink(word(6, "dropped") + .30, .26, 1, 1.)
done = word(7, "done"); [put(C[7] + .28 + i * .24, band(900, 4000, 80 + i, 5000) * np.sin(np.pi * np.arange(5000) / 5000), .045) for i in range(int(max(0, done - C[7] - .8) / .24))]; whoosh(done, .10, .05)
for i in range(3): d = T(.07); put(C[8] + .35 + i * .22, band(500, 2000, 90 + i, len(d)) * np.exp(-d * 60) + .8 * np.sin(2 * np.pi * 620 * d) * np.exp(-d * 70), .07)  # hooves
bad = word(8, "bad") + .25; d = T(.55); put(bad, band(120, 1500, 47, len(d)) * (.55 + .45 * np.sign(np.sin(2 * np.pi * 27 * d))) * np.exp(-d * 6), .20)  # snort
clink(word(9, "pebble") + .10, .32, 2); sl = C[10] + .72; d = T(.26); put(sl, np.sin(2 * np.pi * (260 * d + 1300 * d ** 2)) * np.sin(np.pi * d / .26) * .5 + band(700, 3000, 53, len(d)) * np.sin(np.pi * d / .26) ** 2 * .5, .12); pop(sl + .24, 950, .12)  # slurp
d = T(.5); p = 2 * np.pi * np.cumsum(520 + 260 * np.sin(np.pi * d / .5)) / SR; put(C[10] + 1.35, (np.sin(p) + .5 * np.sin(2 * p) + .25 * np.sin(3 * p)) * np.sin(np.pi * d / .5) ** .7, .035)
clink(word(11, "pebble") + .10, .32, 3); two = word(13, "two") + .10; clink(two, .32, 4); clink(two + .42, .38, 5)
# Tobias sings, a little off the note
q = word(12, "sang") - .05
for i, (f, L) in enumerate(((196, .42), (247, .40), (233, .36), (311, .62), (277, .5), (370, .55))):
    if q + L > C[13]: L = max(.1, C[13] - q)
    d = T(L); ph = np.cumsum(f * (1 + .022 * np.sin(2 * np.pi * 6.2 * d) - .05 * np.exp(-d * 16))) / SR; y = sum(np.sin(2 * np.pi * h * ph) / h * (1.8 * np.exp(-((h * f - 720) / 170) ** 2) + 1.2 * np.exp(-((h * f - 1180) / 230) ** 2) + .18) for h in range(1, 14)); put(q, y * np.clip(d / .04, 0, 1) * np.clip((L - d) / .05, 0, 1), .045); q += L
    if q >= C[13] - .1: break
# music: the plucked tune of this street, brighter while he counts, stopping dead for each pebble
SC = [146.8, 174.6, 196, 220, 261.6, 293.7]; PAT = [0, 3, 1, 3, 2, 4, 3, 1]; MAJ = [174.6, 220, 261.6, 349.2, 440, 523.3]
def tune(a, b, S=SC, g=.05, st=.36, tr=1.):
    k, q = 0, a
    while q < b - .12: pluck(q, S[PAT[k % 8]] * tr, g * (.65 if k % 4 else 1)); q += st; k += 1
U = 2 ** (5 / 12); tune(.05, C[1], g=.05, st=.38); tune(C[1], C[3], MAJ, .042, .42); tune(C[3] + .1, C[5], SC, .05, .29, U); tune(C[5], hit - .05, MAJ, .05, .31); tune(hit + .5, C[7], SC, .045, .36); tune(C[7], done, SC, .05, .33, U); pluck(done + .02, 146.8, .08); pluck(done + .02, 220, .05)
tune(C[8], bad - .3, MAJ, .05, .31); tune(C[10], sl - .05, MAJ, .05, .31); tune(sl + .45, C[11] - .05, MAJ, .045, .31)
if last == 13: pluck(two + .75, 146.8, .06); pluck(two + .75, 73.4, .06)
e = np.sqrt(np.convolve(v ** 2, np.ones(1470) / 1470, "same")); duck = 1 - .35 * np.clip(np.convolve(e, np.ones(8000) / 8000, "same") / .1, 0, 1)
mix = np.tanh((v + fx * .8 * duck) * 1.1) * np.clip((dur - t) / .25, 0, 1); sf.write(R / "public/raw.wav", mix / np.abs(mix).max() * .9, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(R / "public/raw.wav"), "-af", "loudnorm=I=-14.5:TP=-1.5:LRA=11", "-ar", str(SR), str(R / "public/pebble.wav")], check=True); (R / "public/raw.wav").unlink()
print("sound", round(dur, 2), "s; voice over effects", round(20 * np.log10(np.sqrt(np.mean(v ** 2)) / np.sqrt(np.mean((fx * .8 * duck) ** 2))), 1), "dB")
