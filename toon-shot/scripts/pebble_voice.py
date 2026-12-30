"""Narration for "The Last Pebble" (Kokoro, free and local). usage: pebble_voice.py <kokoro folder>
A "|" inside a line starts a new shot at that word, so a sentence is read in one breath while the picture cuts."""
import sys, json, re, hashlib, pickle, tempfile, numpy as np, soundfile as sf
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from kokoro_onnx import Kokoro
from faster_whisper import WhisperModel
R = Path(__file__).resolve().parent.parent; SR = 44100
F, M, W = 1.27, 1.17, 1.07  # brisk, medium, slow
LINES = [  # text ("/" first = new shot), speed, pause after, level
    ("/This man was one pebble away, from never speaking to his brother again.", 1.22, .34, 1),
    ("/His name was Micah, and he had heard that Jesus told people to forgive, seventy times seven times.", F, .24, 1), ("/Everybody else heard mercy.", M, .20, .95), ("/Micah heard a number.", M, .34, 1),
    ("/So he did the sum, |bought a clay jar, |and every time his brother Tobias wronged him, he dropped in one pebble.", F, .24, 1), ("/At four hundred and ninety, he was done.", M, .42, 1),
    ("/Tobias borrowed the donkey, and brought it back in a bad mood.", F, .20, 1), ("/Pebble.", M, .30, 1), ("/He ate the fish Micah was saving for supper.", F, .20, 1), ("/Pebble.", M, .30, 1),
    ("/He sang at Micah's wedding, and nobody had asked him to.", F, .28, 1), ("/Two pebbles.", M, .50, 1),
    ("/It took nine years.", M, .34, .95), ("/Then one night, Asa, the boy next door, who had been keeping count, ran down the street shouting,", F, .12, 1), ("Four hundred and eighty-nine!", 1.2, .45, 1.15),
    ("/The next morning, Tobias broke Micah's gate.", M, .50, 1), ("/Micah didn't even shout. |He smiled, picked up the last pebble, |and carried that jar all the way to his brother's house, with half the street walking behind him.", F, .45, 1),
    ("/But when Tobias opened the door, |there was a jar on his shelf, exactly like it.", M, .55, .97), ("/Micah went cold.", M, .28, .95), ("You've been counting me?", M, .45, 1),
    ("/For years, said Tobias.", W, .30, .93), ("/The day you sold our father's coat.", W, .30, .93), ("/The winter you wouldn't open your door to me.", W, .34, .93), ("/One pebble, every time.", W, .50, .93),
    ("/Micah looked inside.", M, .30, .95), ("It was empty.", W, .60, .95), ("/Then where are they?", M, .40, 1),
    ("/Tobias pointed down.", M, .32, .95), ("/The whole path to his house, the one Micah had just walked up, was made of pebbles.", 1.13, .60, .97),
    ("/I pour them out every night, he said.", W, .30, .93), ("It keeps your feet out of the mud, when you visit.", W, .80, .93),
    ("/Nobody said a word.", W, .40, .92), ("/Then Micah turned his own jar over, and four hundred and eighty-nine stones rolled onto the path.", 1.13, .70, .97),
    ("/Asa tugged his sleeve.", M, .22, .97), ("So what number are we on now?", M, .45, 1), ("/Micah looked at his brother.", M, .28, .95), ("I've lost count.", W, .55, .95),
    ("/Good, said Tobias.", M, .22, 1), ("Because I need the donkey.", M, .85, 1),
    ("/Peter asked Jesus, Lord, how often shall my brother sin against me, and I forgive him? Until seven times?", 1.13, .35, 1), ("/Jesus said to him, I don't tell you until seven times, but, until seventy times seven.", 1.09, 1.2, 1)]
SAY = {"Asa": "Aisa"}  # spelled the way it should sound
spell = lambda t: re.sub("|".join(SAY), lambda m: SAY[m[0]], t)
def boot():
    global ko, wh; ko = Kokoro(f"{sys.argv[1]}/kokoro-v1.0.int8.onnx", f"{sys.argv[1]}/voices-v1.0.bin"); wh = WhisperModel("small.en", compute_type="int8", cpu_threads=1)
def say(s, sp):
    a, sr = ko.create(s, voice="am_michael", speed=sp, lang="en-us"); n = int(len(a) * SR / sr); a = np.interp(np.arange(n) * sr / SR, np.arange(len(a)), a)
    on = np.where(np.abs(a) > .024 * np.abs(a).max())[0]; return a[max(0, on[0] - 400):on[-1] + 2500]
def words(a):
    x = np.interp(np.arange(0, len(a), SR / 16000), np.arange(len(a)), a).astype(np.float32); x = np.concatenate([np.zeros(3200, np.float32), x, np.zeros(4800, np.float32)])
    return [(re.sub(r"\W", "", w.word.lower()), round(max(0, w.start - .2), 3), round(max(0, w.end - .2), 3)) for s in wh.transcribe(x, word_timestamps=True)[0] for w in s.words]
def one(job):  # finished lines are kept, so a small change only records what changed
    f = Path(tempfile.gettempdir()) / ("pebble-" + hashlib.md5(repr(job).encode()).hexdigest() + ".pkl")
    if f.exists(): return pickle.loads(f.read_bytes())
    t, sp = job
    a = say(t, sp); r = (a, words(a)); f.write_bytes(pickle.dumps(r)); return r
with ProcessPoolExecutor(3, initializer=boot) as ex: takes = list(ex.map(one, [(spell(l[0].lstrip("/").replace("|", "")), l[1]) for l in LINES]))
x, out, shots, heard, parts = .25, [], [], [], []
for (txt, sp, gap, lev), (a, ws) in zip(LINES, takes):
    new, body = txt[0] == "/", txt.lstrip("/"); heard.append(" ".join(w[0] for w in ws)); at = x
    if new: shots.append(max(0, round(at - .11, 3)) if shots else 0.)
    pre = body.split("|"); seen = 0
    for i, p in enumerate(pre[:-1]):
        k = re.sub(r"\W", "", pre[i + 1].split()[0].lower()); seen += len(p.split()); c = min((w for w in ws if w[0] == k), key=lambda w: abs(ws.index(w) - seen)); shots.append(round(float(at + c[1]) - .07, 3))
    out.append(dict(shot=len(shots) - 1 - (len(pre) - 1), text=body, a=round(at, 3), b=round(at + len(a) / SR, 3), words=[[w, round(float(at + p), 3), round(float(at + q), 3)] for w, p, q in ws])); parts.append((at, a, lev)); x += len(a) / SR + gap
dur = round(x, 2); v = np.zeros(int(dur * SR) + 1)
for at, a, lev in parts: k = int(at * SR); m = min(len(a), len(v) - k); v[k:k + m] += a[:m] / np.sqrt(np.mean(a ** 2)) * .135 * lev
sf.write(R / "public/pebble-voice.wav", v, SR, subtype="FLOAT"); (R / "src/pebble-voice.json").write_text(json.dumps(dict(dur=dur, cuts=shots, lines=out)))
n = sum(len(l[0].replace("|", "").split()) for l in LINES); print(dur, "s", n, "words", round(n / dur * 60), "wpm", len(shots), "shots"); print("\n".join(heard)); print([(i, c) for i, c in enumerate(shots)])
