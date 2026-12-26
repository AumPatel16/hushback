"""Speaks the film's script with Kokoro, an open neural voice (Apache 2.0), entirely on this computer.
Usage: python3 tools/voice.py KOKORO_FOLDER [voice] [speed] [outdir]     writes line-00.wav ... (default: tools/voice/)
KOKORO_FOLDER holds   m/    from huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX   (config, tokenizer, onnx/model.onnx, voices/*.bin)
                      js/   kokoro.web.js from npm kokoro-js@1.2.1, ort-wasm-simd-threaded.jsep.{mjs,wasm} from npm @huggingface/transformers@3.5.1"""
import base64, functools, http.server, json, os, pathlib, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chrome import Chrome
root = pathlib.Path(__file__).resolve().parent.parent
kit = os.path.abspath(sys.argv[1]); voice = sys.argv[2] if len(sys.argv) > 2 else 'af_heart'; speed = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
out = pathlib.Path(sys.argv[4] if len(sys.argv) > 4 else root / 'tools/voice'); out.mkdir(parents=True, exist_ok=True)

class Files(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm'}
    def do_GET(self):
        if self.path == '/blank':
            self.send_response(200); self.send_header('Content-Type', 'text/html'); self.end_headers(); self.wfile.write(b'<!doctype html><title>voice</title>'); return
        super().do_GET()
    def end_headers(self):  # lets the page use several processor cores
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin'); self.send_header('Cross-Origin-Embedder-Policy', 'require-corp'); super().end_headers()
    def log_message(self, *a): pass

PAGE = r'''(async function () {
  var real = window.fetch; // everything the library asks the model site for comes from the local folder instead
  window.fetch = function (u, o) { u = String(u && u.url || u); var m = u.match(/huggingface\.co\/[^\/]+\/[^\/]+\/resolve\/[^\/]+\/(.*)$/); if (m) u = '/m/' + m[1]; else if (/^https?:/.test(u) && u.indexOf(location.origin)) return Promise.reject(new Error('blocked ' + u)); return real(u, o); };
  var K = await import('/js/kokoro.web.js'); K.env.wasmPaths = location.origin + '/js/';
  window.TTS = await K.KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'wasm' });
  window.SAY = async function (text, voice, speed) {
    var a = await TTS.generate(text, { voice: voice, speed: speed }), x = a.audio, r = a.sampling_rate, i = 0, j = x.length - 1; while (i < j && Math.abs(x[i]) < .006) i++; while (j > i && Math.abs(x[j]) < .006) j--;
    i = Math.max(0, i - Math.round(r * .03)); j = Math.min(x.length, j + Math.round(r * .12)); x = x.slice(i, j); var n = x.length, dv = new DataView(new ArrayBuffer(44 + n * 2)), s = function (o, t) { for (var k = 0; k < t.length; k++) dv.setUint8(o + k, t.charCodeAt(k)); }, fade = Math.round(r * .01);
    s(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, r, true); dv.setUint32(28, r * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); s(36, 'data'); dv.setUint32(40, n * 2, true);
    for (var k = 0; k < n; k++) dv.setInt16(44 + k * 2, Math.max(-1, Math.min(1, x[k] * Math.min(1, k / fade, (n - k) / fade))) * 32767, true);
    var u = new Uint8Array(dv.buffer), o = ''; for (k = 0; k < u.length; k += 32768) o += String.fromCharCode.apply(null, u.subarray(k, k + 32768)); return btoa(o);
  }; return self.crossOriginIsolated;
})()'''

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Files, directory=kit)); threading.Thread(target=srv.serve_forever, daemon=True).start()
c = Chrome(800, 450)
try:
    c.goto((root / 'tools/film.html').as_uri(), 1.5); lines = [' '.join(x).replace('\u2019', "'") for x in c.eval('LINES')]
    c.goto('http://127.0.0.1:%d/blank' % srv.server_port); c.eval(PAGE, timeout=300); total = 0
    for i, l in enumerate(lines):
        b = base64.b64decode(c.eval('SAY(%s,%s,%s)' % (json.dumps(l), json.dumps(voice), speed), timeout=300)); (out / ('line-%02d.wav' % i)).write_bytes(b); total += (len(b) - 44) / 48000
    print('%s: %d lines, %.1f seconds of speech' % (voice, len(lines), total), [e for e in c.errors if 'favicon' not in e][:3] or '')
finally: c.close(); srv.shutdown()
