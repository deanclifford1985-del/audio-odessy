// Audio Odessy Mobile preview server (Replit).
// Expo runs on 8081. This listens on 3000 (Replit's preview port):
//  - a browser opening "/" gets a test page: phone-sized live game + QR code for Expo Go
//  - everything else (Expo Go, Metro bundles, hot-reload sockets) is passed straight to Expo
const http = require('http');
const net = require('net');
const QRCode = require('qrcode');

const PORT = +process.env.PORT || 3000;
const EXPO = 8081;
const DOMAIN = process.env.REPLIT_DEV_DOMAIN || 'localhost:' + PORT;
const EXP_URL = 'exps://' + DOMAIN;
const GAME = require('./app.json').expo.extra.gameUrl;

let qrSvg = '';
QRCode.toString(EXP_URL, { type: 'svg', margin: 1, width: 220 }).then(s => (qrSvg = s));

const page = () => `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Audio Odessy Mobile</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;background:#1c0f08;color:#f3e6c8;display:flex;gap:32px;
 justify-content:center;align-items:flex-start;padding:24px;flex-wrap:wrap}
.phone{width:390px;height:780px;max-height:calc(100vh - 48px);border:12px solid #111;border-radius:44px;overflow:hidden;
 background:#000;box-shadow:0 10px 40px #0008}
.phone iframe{width:100%;height:100%;border:0}
.side{max-width:340px}
h1{margin:0 0 6px;font-size:26px}
.qr{background:#fff;border-radius:14px;padding:10px;width:220px;margin:14px 0}
code{background:#0004;padding:2px 6px;border-radius:6px;word-break:break-all}
ol{padding-left:20px;line-height:1.5}
.ok{color:#e8c36a}
</style></head><body>
<div class="phone"><iframe src="${GAME}" allow="autoplay; fullscreen"></iframe></div>
<div class="side">
 <h1>Audio Odessy Mobile</h1>
 <div class="ok">● Expo dev server running</div>
 <p>Left: the live game at phone size, which is what the app shows.</p>
 <p><b>Test the real app on your iPhone:</b></p>
 <ol>
  <li>Install <b>Expo Go</b> from the App Store.</li>
  <li>Open the iPhone Camera and scan this code:</li>
 </ol>
 <div class="qr">${qrSvg}</div>
 <p>Or in Expo Go, enter: <code>${EXP_URL}</code></p>
 <p style="opacity:.7;font-size:13px">The app loads ${GAME}, so game updates show up in the app automatically.</p>
</div></body></html>`;

const isBrowser = req =>
  req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?')) &&
  !req.headers['expo-platform'] && !/expo\+json|multipart/.test(req.headers.accept || '');

http.createServer((req, res) => {
  if (isBrowser(req)) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(page());
  }
  const p = http.request({ host: '127.0.0.1', port: EXPO, path: req.url, method: req.method,
    headers: req.headers }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  p.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('Expo is starting… refresh in a few seconds.'); });
  req.pipe(p);
}).on('upgrade', (req, sock, head) => {
  const up = net.connect(EXPO, '127.0.0.1', () => {
    let h = `${req.method} ${req.url} HTTP/1.1\r\n`;
    for (let i = 0; i < req.rawHeaders.length; i += 2) h += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
    up.write(h + '\r\n'); if (head && head.length) up.write(head);
    sock.pipe(up).pipe(sock);
  });
  up.on('error', () => sock.destroy()); sock.on('error', () => up.destroy());
}).listen(PORT, '0.0.0.0', () => console.log('Audio Odessy Mobile preview on :' + PORT + ' -> Expo :' + EXPO));
