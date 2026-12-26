"""Drives a private headless Chrome over the DevTools pipe. Standard library only."""
import base64, json, os, shutil, subprocess, tempfile, select, time

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

class Chrome:
    def __init__(self, width=1920, height=1080, scale=1):
        self.dir = tempfile.mkdtemp(prefix='hushback-chrome-')
        r_in, self.w = os.pipe(); self.r, w_out = os.pipe()
        def fds():
            a, b = os.dup(r_in), os.dup(w_out); os.dup2(a, 3); os.dup2(b, 4)
        self.p = subprocess.Popen([CHROME, '--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + self.dir, '--no-first-run',
            '--no-default-browser-check', '--use-angle=metal', '--ignore-gpu-blocklist', '--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required',
            '--mute-audio', '--hide-scrollbars', '--window-size=%d,%d' % (width, height), 'about:blank'],
            preexec_fn=fds, close_fds=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.close(r_in); os.close(w_out)
        self.n = 0; self.buf = b''; self.sid = None; self.logs = []; self.errors = []
        t = [x for x in self.call('Target.getTargets')['targetInfos'] if x['type'] == 'page'][0]
        self.sid = self.call('Target.attachToTarget', targetId=t['targetId'], flatten=True)['sessionId']
        for d in ('Page', 'Runtime', 'Log'): self.call(d + '.enable')
        self.call('Emulation.setDeviceMetricsOverride', width=width, height=height, deviceScaleFactor=scale, mobile=False)

    def _read(self, timeout):
        while b'\0' not in self.buf:
            if not select.select([self.r], [], [], timeout)[0]: raise TimeoutError('Chrome did not answer')
            d = os.read(self.r, 1 << 20)
            if not d: raise EOFError('Chrome closed')
            self.buf += d
        m, self.buf = self.buf.split(b'\0', 1)
        return json.loads(m)

    def _event(self, m):
        k, p = m.get('method'), m.get('params', {})
        if k == 'Runtime.exceptionThrown':
            d = p['exceptionDetails']; self.errors.append(d.get('exception', {}).get('description') or d.get('text'))
        elif k == 'Runtime.consoleAPICalled':
            s = p['type'] + ': ' + ' '.join(str(a.get('value', a.get('description'))) for a in p['args'])
            (self.errors if p['type'] == 'error' else self.logs).append(s)
        elif k == 'Log.entryAdded' and p['entry']['level'] == 'error': self.errors.append(p['entry']['text'] + ' ' + p['entry'].get('url', ''))

    def call(self, method, timeout=120, **params):
        self.n += 1; msg = {'id': self.n, 'method': method, 'params': params}
        if self.sid: msg['sessionId'] = self.sid
        os.write(self.w, json.dumps(msg).encode() + b'\0')
        while True:
            m = self._read(timeout)
            if m.get('id') == self.n:
                if 'error' in m: raise RuntimeError(method + ': ' + m['error']['message'])
                return m['result']
            self._event(m)

    def goto(self, url, wait=.8):
        self.call('Page.navigate', url=url); time.sleep(wait); self.eval('1')

    def eval(self, js, timeout=120):
        r = self.call('Runtime.evaluate', timeout=timeout, expression=js, awaitPromise=True, returnByValue=True, userGesture=True)
        if 'exceptionDetails' in r:
            d = r['exceptionDetails']; raise RuntimeError(d.get('exception', {}).get('description') or d['text'])
        return r['result'].get('value')

    def shot(self, path=None, fmt='png', quality=None):
        a = {'format': fmt}
        if quality: a['quality'] = quality
        d = base64.b64decode(self.call('Page.captureScreenshot', **a)['data'])
        if path: open(path, 'wb').write(d)
        return d

    def close(self):
        try: self.call('Browser.close', timeout=5)
        except Exception: pass
        try: self.p.wait(5)
        except Exception: self.p.kill()
        os.close(self.w); os.close(self.r); shutil.rmtree(self.dir, ignore_errors=True)
