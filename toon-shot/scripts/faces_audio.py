"""Soft pop on each change of expression, over light ambience. Timed from src/faces.json."""
import json, numpy as np, wave
from pathlib import Path
R = Path(__file__).resolve().parent.parent; m = json.loads((R / "src/faces.json").read_text()); SR = 44100
dur = m["turn"] + m["each"] * len(m["order"]) + m["tail"]; n = int(dur * SR); t = np.arange(n) / SR
f = np.fft.rfft(np.random.default_rng(1).standard_normal(n)); q = np.maximum(np.fft.rfftfreq(n, 1 / SR), 1); a = np.fft.irfft(f * np.exp(-(np.log(q / 400) / .8) ** 2), n); x = a / np.abs(a).max() * .05
for i in range(len(m["order"])):
    d = np.maximum(t - m["turn"] - i * m["each"], 0); x += (d > 0) * .5 * np.exp(-d * 26) * np.sin(2 * np.pi * (330 * d + 5 * (1 - np.exp(-d * 45))))
x *= np.clip((dur - t) / .3, 0, 1); x *= .7 / np.abs(x).max()
with wave.open(str(R / "public/faces.wav"), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
