"""Free local narration (Kokoro) + word timings (Whisper) + synthesised sound bed.
usage: audio.py <folder holding kokoro-v1.0.int8.onnx and voices-v1.0.bin>"""
import sys, json, re, numpy as np, soundfile as sf
from pathlib import Path
R = Path(__file__).resolve().parent.parent
TEXT = "In the driest village in the desert, one old man never locked his well. “Take what you need.” Then one night, someone came for all of it."
EMPH = {"driest", "never", "locked", "need.”", "all", "of", "it."}
LEAD, TAIL, SR = 0.25, 1.0, 44100

def voice(k):
    from kokoro_onnx import Kokoro
    ko = Kokoro(f"{k}/kokoro-v1.0.int8.onnx", f"{k}/voices-v1.0.bin")
    a, sr = ko.create(TEXT.replace("“", "").replace("”", ""), voice="am_michael", speed=1.12, lang="en-us")
    n = int(len(a) * SR / sr)
    return np.interp(np.arange(n) * sr / SR, np.arange(len(a)), a)

def words(a):
    from faster_whisper import WhisperModel
    x = np.interp(np.arange(0, len(a), SR / 16000), np.arange(len(a)), a).astype(np.float32)
    seg, _ = WhisperModel("base", compute_type="int8").transcribe(x, word_timestamps=True, language="en", initial_prompt=TEXT)
    got = [w for s in seg for w in s.words if re.search(r"\w", w.word)]
    src = TEXT.split()
    norm = lambda s: re.sub(r"\W", "", s.lower())
    assert [norm(w.word) for w in got] == [norm(w) for w in src], [w.word for w in got]
    return [dict(t=t, s=round(w.start + LEAD, 3), e=round(w.end + LEAD, 3), em=t in EMPH) for t, w in zip(src, got)]

def band(n, lo, hi, seed):
    f = np.fft.rfft(np.random.default_rng(seed).standard_normal(n)); q = np.fft.rfftfreq(n, 1 / SR)
    f *= np.exp(-((np.log(np.maximum(q, 1)) - np.log((lo * hi) ** .5)) / np.log(hi / lo)) ** 2 * 2)
    x = np.fft.irfft(f, n); return x / np.abs(x).max()

a = voice(sys.argv[1]); w = words(a)
dur = round(LEAD + len(a) / SR + TAIL, 2); n = int(dur * SR); t = np.arange(n) / SR
take = next(x for x in w if "Take" in x["t"]); then = next(x for x in w if x["t"] == "Then")
cut1, cut2 = take["s"] - .12, then["s"] - .10
v = np.zeros(n); i = int(LEAD * SR); v[i:i + len(a)] = a / np.abs(a).max()
night = np.clip((t - cut2) / .15, 0, 1)
mix = v * .8 + band(n, 180, 900, 1) * .035 * (1 + .5 * np.sin(t * 1.3)) * (1 - night * .5)
for f0, at in [(3100, .5), (3500, .75), (2900, 1.9), (3300, 2.15), (3000, 3.3)]:      # birds
    e = np.exp(-((t - at) / .035) ** 2); mix += .03 * e * np.sin(2 * np.pi * (f0 * t + 900 * (t - at) ** 2 * 8))
mix += night * .02 * np.sin(2 * np.pi * 4300 * t) * np.clip(np.sin(2 * np.pi * 17 * t), 0, 1) * (np.sin(2 * np.pi * 1.4 * t) > -.2)  # crickets
for c in (cut1, cut2):                                                                 # whip whoosh
    mix += .3 * band(n, 500, 3500, 3) * np.exp(-((t - c) / .11) ** 2)
q = np.maximum(t - cut2, 0); mix += .4 * (t > cut2) * np.exp(-q * 3) * np.sin(2 * np.pi * (46 * q + 6 * (1 - np.exp(-q * 6))))  # boom
N, STEP, T, RAMP = 4, .4, 1.95, .35                                                    # same walk as Shot.tsx
tt = np.clip(t - cut2, 0, T); vel = N * STEP / (T - RAMP)
dist = np.where(tt < RAMP, vel * tt ** 2 / (2 * RAMP), np.where(tt > T - RAMP, N * STEP - vel * (T - tt) ** 2 / (2 * RAMP), vel * (tt - RAMP / 2)))
for k in range(1, N + 2):                                                              # footsteps land with the feet
    q = t[min(n - 1, np.searchsorted(dist, min(N * STEP - 1e-3, (k - .6) * STEP)))]
    d = np.maximum(t - q, 0); mix += .12 * band(n, 300, 1800, int(q * 100)) * (t > q) * np.exp(-d * 28)
mix = np.tanh(mix * 1.15) * np.clip((dur - t) / .25, 0, 1)
sf.write(R / "public/raw.wav", mix * .92 / np.abs(mix).max(), SR)
import subprocess                                                                      # social loudness, about -14 LUFS
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(R / "public/raw.wav"), "-af", "volume=3.6dB,alimiter=limit=0.84:level=false", "-ar", str(SR), str(R / "public/mix.wav")], check=True)
(R / "public/raw.wav").unlink()
(R / "src/timing.json").write_text(json.dumps(dict(dur=dur, cut1=round(cut1, 3), cut2=round(cut2, 3), words=w), indent=1, ensure_ascii=False))
print(dur, cut1, cut2, [(x["t"], x["s"]) for x in w])
