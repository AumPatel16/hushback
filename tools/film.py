"""Builds media/how-to-play.mp4 (macOS only: uses the built-in encoder).
Usage: python3 tools/film.py            whole film
       python3 tools/film.py 3 12.5 40  just save stills at those seconds into $OUT
       python3 tools/film.py ui         take a new picture of the choice screen"""
import array, base64, json, os, pathlib, shutil, subprocess, sys, tempfile, time, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chrome import Chrome
root = pathlib.Path(__file__).resolve().parent.parent; JOBS = 6; RATE = os.environ.get('RATE', '1500000')
PAGE = (root / 'tools/film.html').as_uri()

def open_set(dur):
    c = Chrome(1920, 1080); c.goto(PAGE, 1.5); c.eval('FILM.ready()'); return c, c.eval('FILM.prepare(%s)' % json.dumps(dur))

def pauses(x, rate):
    """Quiet stretches inside a spoken line, as (start, end) in seconds."""
    hop = rate // 100; e = [sum(abs(v) for v in x[i:i + hop]) / hop for i in range(0, len(x) - hop, hop)]; lim = max(e) * .035; out, a = [], None
    for i, v in enumerate(e + [1e9]):
        if v < lim: a = i if a is None else a
        else:
            if a is not None and i - a >= 7 and a > 5 and i < len(e) - 5: out.append((a / 100, i / 100))
            a = None
    return out

def anchors(text, x, rate):
    """[[letter, second], ...]: pairs punctuation with the pauses heard, so captions change when the voice does."""
    n, end, ps = len(text), len(x) / rate, pauses(x, rate); quiet = sum(b - a for a, b in ps); talk = end - quiet
    pts = [(i, 1.0 if ch in '.!?' else .45) for i, ch in enumerate(text[:-2]) if ch in '.,!?:' and text[i + 1] == ' ']
    said, q = [], 0  # seconds of talking before each pause
    for a, b in ps: said.append(a - q); q += b - a
    best = {(0, 0): (0, None)}  # cheapest pairing of the first i marks with the first j pauses
    for i in range(len(pts) + 1):
        for j in range(len(ps) + 1):
            c = []
            if i and (i - 1, j) in best: c.append((best[i - 1, j][0] + pts[i - 1][1], (i - 1, j)))
            if j and (i, j - 1) in best: c.append((best[i, j - 1][0] + 2.5 * (ps[j - 1][1] - ps[j - 1][0]), (i, j - 1)))
            if i and j: c.append((best[i - 1, j - 1][0] + 1.6 * abs(pts[i - 1][0] / n * talk - said[j - 1]) / max(1.5, talk * .35), (i - 1, j - 1)))
            if c: best[i, j] = min(c)
    k, out = (len(pts), len(ps)), []
    while best[k][1]:
        p = best[k][1]
        if p == (k[0] - 1, k[1] - 1): out[:0] = [[pts[k[0] - 1][0] + 1, ps[k[1] - 1][0]], [pts[k[0] - 1][0] + 2, ps[k[1] - 1][1]]]
        k = p
    return [[0, 0]] + out + [[n, end]]

def voices(work):
    """The spoken lines in tools/voice/ (made by tools/voice.py) with their timing."""
    c = Chrome(800, 450); c.goto(PAGE, 1.5); lines = [' '.join(x) for x in c.eval('LINES')]; c.close(); files, marks = [], []
    for i, l in enumerate(lines):
        f = os.environ.get('VOICE', str(root / 'tools/voice')) + '/line-%02d.wav' % i; w = wave.open(f); x = array.array('h', w.readframes(w.getnframes())); marks.append(anchors(l, x, w.getframerate())); w.close(); files.append(f)
    return files, marks

def worker(a, b, dur, out):
    c, _ = open_set(dur)
    try:
        c.eval('FILM.wind(%d)' % a, timeout=300)
        for i in range(a, b): c.eval('FILM.step(true)'); c.shot('%s/%05d.jpg' % (out, i), 'jpeg', 93)
        if c.errors: print('errors', c.errors[:3])
    finally: c.close()

def screen():
    """tools/ui.jpg: a real picture of the choice screen, taken from the game."""
    c = Chrome(1920, 1080); c.goto((root / 'index.html').as_uri(), 3)
    while not c.eval('!!(window.HB && HB.debug && HB.scene.renderer)'): time.sleep(.3)
    print(c.eval((root / 'tests/jump.js').read_text() + ";jump('choose', { players: 6, seed: 23, when: g => g.hour > 2 && g.hour < 6 && g.turn > 1 && !g.omen && g.moves.length === 3 && HB.noiseTotal(g) < 15 && g.players[g.turn].coins > 11 && g.moves.some(m => HB.STALLS.includes(m.dest) && !g.stalls[m.dest]) })")); time.sleep(6); c.shot(str(root / 'tools/ui.jpg'), 'jpeg', 92); c.close()

def main():
    if sys.argv[1:] == ['ui']: return screen()
    work = tempfile.mkdtemp(prefix='hushback-film-')
    try:
        files, dur = voices(work); stills = [float(x) for x in sys.argv[1:]]
        c, info = open_set(dur); print('%.1f seconds, %d frames, cues %s' % (info['length'], info['frames'], [round(x, 1) for x in info['cues']])); wav = work + '/mix.wav'
        if not stills: open(wav, 'wb').write(base64.b64decode(c.eval('FILM.mix(%s)' % json.dumps([base64.b64encode(open(f, 'rb').read()).decode() for f in files]), timeout=300)))
        if c.errors: print('errors', c.errors[:3])
        c.close(); n = info['frames']; me = [sys.executable, os.path.abspath(__file__), '--worker']; t = time.time()
        if stills:
            fs = [int(s * 30) for s in stills]; ps = [subprocess.Popen(me + [str(f), str(f + 1), json.dumps(dur), os.environ['OUT']]) for f in fs[:8]]; [p.wait() for p in ps]; print('stills', fs); return
        cut = [round(n * i / JOBS) for i in range(JOBS + 1)]; ps = [subprocess.Popen(me + [str(cut[i]), str(cut[i + 1]), json.dumps(dur), work]) for i in range(JOBS)]
        assert not any([p.wait() for p in ps]), 'a render worker failed'; print('frames rendered in %ds' % (time.time() - t))
        exe = work + '/encode'; subprocess.check_call(['swiftc', '-O', '-suppress-warnings', str(root / 'tools/encode.swift'), '-o', exe])
        subprocess.check_call([exe, work, str(n), '30', wav, work + '/film.mp4', RATE]); [subprocess.check_call([exe, work, str(n), '30', wav, os.environ['OUT'] + '/film-%s.mp4' % x, x]) for x in os.environ.get('ALSO', '').split()]; shutil.copyfile(work + '/film.mp4', root / 'media/how-to-play.mp4')  # the encoder leaves scratch files beside its output
        if os.environ.get('OUT'): shutil.copy(wav, os.environ['OUT'])
        print('%.1f MB' % (os.path.getsize(root / 'media/how-to-play.mp4') / 1e6))
    finally: shutil.rmtree(work, ignore_errors=True)

if len(sys.argv) > 1 and sys.argv[1] == '--worker': worker(int(sys.argv[2]), int(sys.argv[3]), json.loads(sys.argv[4]), sys.argv[5])
else: main()
